-- Etapa 2a: pauta manual e reserva de temas (seção 7), material do cliente (seção 10) e fontes da vaga (seção 9).
-- Sem motor (etapa 6) e sem notícias (etapa 6): a pauta usa o tema fixado pelo Rubens, o banco do cliente e a reserva.

create type public.topic_origin as enum ('owner', 'client_request', 'client_material', 'niche_reserve', 'engine', 'news');
create type public.topic_status as enum ('pending_approval', 'available', 'reserved', 'used', 'discarded');
create type public.material_kind as enum ('audio', 'text', 'transcript', 'free_topic');
create type public.material_status as enum ('new', 'awaiting_transcription', 'processed');

-- Chave para comparar temas: minúsculas, sem acento, só letras e números.
create or replace function private.normalize_topic(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select trim(regexp_replace(
    lower(translate(coalesce(p_text, ''),
      'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
      'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN')),
    '[^a-z0-9]+', ' ', 'g'));
$$;

-- Material que o cliente mandou (Editorial: 2 a 3 por semana). Áudio espera a transcrição (ElevenLabs, etapa 4)
-- ou o Rubens cola o texto.
create table public.client_materials (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  product public.product_kind,
  kind public.material_kind not null,
  title text,
  body text,
  asset_key text,
  status public.material_status not null default 'new',
  received_on date not null default current_date,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_materials_body check (kind = 'audio' or length(trim(coalesce(body, ''))) > 0),
  constraint client_materials_audio_wait check (
    status <> 'awaiting_transcription' or (kind = 'audio' and length(trim(coalesce(body, ''))) = 0)
  )
);
create index client_materials_client on public.client_materials (client_id, created_at desc);
create trigger client_materials_touch before update on public.client_materials
  for each row execute function private.touch_updated_at();

-- Banco de temas. Com client_id: tema do cliente (fixado, pedido, do material, cópia da reserva).
-- Sem client_id: reserva perene da profissão, no nó do nicho, aprovada pelo Rubens uma vez.
create table public.topic_bank (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients (id) on delete cascade,
  niche_node_id uuid references public.niche_nodes (id) on delete cascade,
  product public.product_kind,
  origin public.topic_origin not null,
  status public.topic_status not null default 'available',
  title text not null check (length(trim(title)) between 3 and 300),
  title_key text generated always as (private.normalize_topic(title)) stored,
  angle text,
  notes text,
  material_id uuid references public.client_materials (id) on delete set null,
  source_topic_id uuid references public.topic_bank (id) on delete set null,
  queue_position integer not null default 0,
  used_at timestamptz,
  discarded_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint topic_bank_scope check (
    client_id is not null or (origin = 'niche_reserve' and niche_node_id is not null and product is null)
  ),
  constraint topic_bank_reserve_status check (client_id is not null or status in ('pending_approval', 'available', 'discarded')),
  constraint topic_bank_used check ((status = 'used') = (used_at is not null))
);
create index topic_bank_client_queue on public.topic_bank (client_id, status, queue_position);
create index topic_bank_client_key on public.topic_bank (client_id, title_key);
create index topic_bank_reserve on public.topic_bank (niche_node_id, status) where client_id is null;
create unique index topic_bank_reserve_unique on public.topic_bank (niche_node_id, title_key)
  where client_id is null and status <> 'discarded';
create trigger topic_bank_touch before update on public.topic_bank
  for each row execute function private.touch_updated_at();

-- Tema novo do cliente entra no fim da fila.
create or replace function private.topic_bank_position()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.client_id is not null and new.queue_position = 0 then
    select coalesce(max(queue_position), 0) + 1 into new.queue_position
      from public.topic_bank where client_id = new.client_id;
  end if;
  return new;
end;
$$;
create trigger topic_bank_position before insert on public.topic_bank
  for each row execute function private.topic_bank_position();

-- A peça guarda o tema reservado.
alter table public.content_pieces add column topic_id uuid references public.topic_bank (id) on delete set null;
create unique index content_pieces_one_piece_per_topic on public.content_pieces (topic_id)
  where topic_id is not null and state <> 'cancelled';

-- Fontes anexadas à vaga: só número ou fato com fonte entra no roteiro (seção 9).
create table public.piece_sources (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references public.content_pieces (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  url text check (url is null or url ~* '^https?://'),
  title text,
  excerpt text,
  created_at timestamptz not null default now(),
  constraint piece_sources_content check (url is not null or length(trim(coalesce(excerpt, ''))) > 0)
);
create index piece_sources_piece on public.piece_sources (piece_id);

create or replace function private.piece_sources_fill()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select client_id into new.client_id from public.content_pieces where id = new.piece_id;
  return new;
end;
$$;
create trigger piece_sources_fill before insert or update of piece_id on public.piece_sources
  for each row execute function private.piece_sources_fill();

-- Por que este tema não pode ir para esta peça agora (null = pode).
-- Mesmo tema: reservado em outra vaga, ou usado pelo cliente há menos de 4 semanas (topic.reuse_weeks).
create or replace function private.topic_blocked(p_client_id uuid, p_title_key text, p_piece_id uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when exists (
      select 1 from public.content_pieces p
        join public.topic_bank t on t.id = p.topic_id
       where p.client_id = p_client_id and p.id <> p_piece_id and p.state <> 'cancelled'
         and t.title_key = p_title_key and t.status = 'reserved'
    ) then 'Este tema já está reservado em outra vaga do cliente'
    when exists (
      select 1 from public.topic_bank t
       where t.client_id = p_client_id and t.title_key = p_title_key
         and t.status = 'used'
         and t.used_at > now() - make_interval(weeks => coalesce((private.setting('topic.reuse_weeks'))::int, 4))
    ) then 'O cliente usou este tema há menos de 4 semanas'
    else null
  end;
$$;

-- Devolve um tema reservado ao topo da fila do cliente.
create or replace function private.release_topic(p_topic_id uuid)
returns void
language sql
set search_path = ''
as $$
  update public.topic_bank t
     set status = 'available',
         queue_position = coalesce((
           select min(o.queue_position) from public.topic_bank o
            where o.client_id = t.client_id and o.status = 'available'
         ), 1) - 1
   where t.id = p_topic_id and t.status = 'reserved';
$$;

-- O nó do cliente é o nó da reserva ou fica abaixo dele?
create or replace function private.node_within(p_node_id uuid, p_ancestor_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  with recursive up as (
    select id, parent_id from public.niche_nodes where id = p_node_id
    union all
    select n.id, n.parent_id from public.niche_nodes n join up on n.id = up.parent_id
  )
  select exists (select 1 from up where id = p_ancestor_id);
$$;

-- Usar o tema na vaga (botão "Usar na vaga" e pauta automática).
create or replace function public.assign_topic(p_piece_id uuid, p_topic_id uuid)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_piece public.content_pieces;
  v_topic public.topic_bank;
  v_node uuid;
  v_reason text;
begin
  select * into v_piece from public.content_pieces where id = p_piece_id for update;
  if not found then
    raise exception 'Peça não encontrada';
  end if;
  if v_piece.state not in ('planned', 'topic_ready', 'awaiting_script_approval', 'needs_owner') then
    raise exception 'O tema só muda antes de o roteiro ser aprovado';
  end if;

  select * into v_topic from public.topic_bank where id = p_topic_id for update;
  if not found then
    raise exception 'Tema não encontrado';
  end if;

  if v_topic.client_id is null then
    if v_topic.status <> 'available' then
      raise exception 'Tema da reserva ainda não foi aprovado';
    end if;
    select niche_node_id into v_node from public.clients where id = v_piece.client_id;
    if v_node is null or not private.node_within(v_node, v_topic.niche_node_id) then
      raise exception 'Este tema da reserva é de outra profissão';
    end if;
    -- A reserva fica; o cliente ganha uma cópia, que é a que se usa.
    insert into public.topic_bank (client_id, niche_node_id, origin, status, title, angle, notes, source_topic_id)
    values (v_piece.client_id, v_topic.niche_node_id, 'niche_reserve', 'available',
            v_topic.title, v_topic.angle, v_topic.notes, v_topic.id)
    returning * into v_topic;
  elsif v_topic.client_id <> v_piece.client_id then
    raise exception 'Tema de outro cliente';
  elsif v_topic.id is distinct from v_piece.topic_id and v_topic.status <> 'available' then
    raise exception 'Este tema não está disponível';
  end if;

  if v_topic.product is not null and v_topic.product <> v_piece.product then
    raise exception 'Este tema é do outro produto';
  end if;
  v_reason := private.topic_blocked(v_piece.client_id, v_topic.title_key, v_piece.id);
  if v_reason is not null then
    raise exception '%', v_reason;
  end if;

  if v_piece.topic_id is not null and v_piece.topic_id <> v_topic.id then
    perform private.release_topic(v_piece.topic_id);
  end if;
  update public.topic_bank set status = 'reserved' where id = v_topic.id;
  update public.content_pieces
     set topic_id = v_topic.id,
         topic_title = v_topic.title,
         state = case when state in ('planned', 'awaiting_script_approval', 'needs_owner')
                      then 'topic_ready'::public.piece_state else state end
   where id = p_piece_id;
  return v_topic.id;
end;
$$;

-- Tirar o tema da vaga: o tema volta ao topo da fila.
create or replace function public.release_piece_topic(p_piece_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_piece public.content_pieces;
begin
  select * into v_piece from public.content_pieces where id = p_piece_id for update;
  if not found then
    raise exception 'Peça não encontrada';
  end if;
  if v_piece.state not in ('planned', 'topic_ready', 'awaiting_script_approval', 'needs_owner') then
    raise exception 'O tema só muda antes de o roteiro ser aprovado';
  end if;
  if v_piece.topic_id is not null then
    perform private.release_topic(v_piece.topic_id);
  end if;
  update public.content_pieces
     set topic_id = null, topic_title = null,
         state = case when state = 'topic_ready' then 'planned'::public.piece_state else state end
   where id = p_piece_id;
end;
$$;

-- Nova ordem da fila de temas do cliente (arrastar para reordenar).
create or replace function public.reorder_topics(p_client_id uuid, p_topic_ids uuid[])
returns void
language sql
set search_path = ''
as $$
  update public.topic_bank t
     set queue_position = o.pos
    from unnest(p_topic_ids) with ordinality as o(id, pos)
   where t.id = o.id and t.client_id = p_client_id;
$$;

-- Cancelou a peça: tema reservado volta ao banco. Roteiro aprovado: tema usado sai do banco.
create or replace function private.piece_topic_effects()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.topic_id is null or new.state = old.state then
    return null;
  end if;
  if new.state = 'cancelled' then
    perform private.release_topic(new.topic_id);
  elsif new.state in ('script_approved', 'production_queued', 'production_in_progress', 'awaiting_final_approval',
                      'final_approved', 'delivered', 'published', 'completed') then
    update public.topic_bank set status = 'used', used_at = now()
     where id = new.topic_id and status = 'reserved';
  end if;
  return null;
end;
$$;
create trigger content_pieces_topic_effects after update of state on public.content_pieces
  for each row execute function private.piece_topic_effects();

-- Pauta automática no prazo do tema (D menos 7), sem motor: 1) fila do cliente (fixado, pedido, material),
-- 2) reserva da profissão. Sem nada: alerta. E avisa antes do prazo se o banco não cobre a semana.
create or replace function public.run_topic_autofill(p_now timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_warn interval := make_interval(hours => coalesce((private.setting('topic.swap_warn_hours'))::int, 24) * 2);
  r record;
  v_topic uuid;
  v_from_queue int := 0;
  v_from_reserve int := 0;
  v_missing int := 0;
  v_short int := 0;
  v_resolved int := 0;
begin
  if not (private.is_owner() or (select auth.role()) = 'service_role') then
    raise exception 'Sem permissão';
  end if;

  for r in
    select p.id as piece_id, p.client_id, p.product, s.id as slot_id, s.cycle_id, c.niche_node_id,
           c.display_name, c.timezone, s.delivery_at
      from public.content_pieces p
      join public.content_slots s on s.id = p.slot_id
      join public.clients c on c.id = p.client_id
     where p.state = 'planned' and p.topic_id is null and p.origin = 'cadence'
       and s.status = 'active' and s.kind = 'cadence'
       and p_now >= s.topic_due_at and p_now < s.delivery_at
       and c.status in ('active', 'onboarding')
     order by s.topic_due_at, s.publish_on, s.position
  loop
    v_topic := null;
    select t.id into v_topic
      from public.topic_bank t
     where t.client_id = r.client_id and t.status = 'available'
       and (t.product is null or t.product = r.product)
       and private.topic_blocked(r.client_id, t.title_key, r.piece_id) is null
     order by t.queue_position, t.created_at
     limit 1;
    if v_topic is not null then
      perform public.assign_topic(r.piece_id, v_topic);
      v_from_queue := v_from_queue + 1;
      continue;
    end if;

    select t.id into v_topic
      from public.topic_bank t
     where t.client_id is null and t.status = 'available' and r.niche_node_id is not null
       and private.node_within(r.niche_node_id, t.niche_node_id)
       and private.topic_blocked(r.client_id, t.title_key, r.piece_id) is null
       and not exists (select 1 from public.topic_bank u
                        where u.client_id = r.client_id and u.source_topic_id = t.id and u.status in ('reserved', 'available'))
     order by t.created_at
     limit 1;
    if v_topic is not null then
      perform public.assign_topic(r.piece_id, v_topic);
      v_from_reserve := v_from_reserve + 1;
      perform public.raise_alert(
        'topic_from_reserve', 'Tema da reserva usado na pauta', 'topic_from_reserve:' || coalesce(r.cycle_id::text, r.slot_id::text),
        'info', r.display_name || ' · ' || r.product::text || ': sem tema na fila, a pauta usou a reserva. Confira ou troque.',
        r.client_id, r.slot_id, r.piece_id);
      continue;
    end if;

    v_missing := v_missing + 1;
    perform public.raise_alert(
      'topic_missing', 'Vaga sem tema: a fila e a reserva estão vazias', 'topic_missing:' || r.piece_id,
      'warning', r.display_name || ' · ' || r.product::text || ' · entrega ' ||
        to_char(r.delivery_at at time zone r.timezone, 'DD/MM HH24:MI'),
      r.client_id, r.slot_id, r.piece_id);
  end loop;

  -- Aviso antes do prazo do tema: vagas sem tema chegando e banco que não cobre.
  for r in
    select p.client_id, p.product, c.display_name, c.niche_node_id, count(*) as needed,
           min(s.topic_due_at) as first_due
      from public.content_pieces p
      join public.content_slots s on s.id = p.slot_id
      join public.clients c on c.id = p.client_id
     where p.state = 'planned' and p.topic_id is null and p.origin = 'cadence'
       and s.status = 'active' and s.kind = 'cadence'
       and s.topic_due_at > p_now and s.topic_due_at <= p_now + v_warn
       and c.status in ('active', 'onboarding')
     group by p.client_id, p.product, c.display_name, c.niche_node_id
  loop
    if r.needed > (
      select count(*) from public.topic_bank t
       where t.status = 'available'
         and ((t.client_id = r.client_id and (t.product is null or t.product = r.product))
           or (t.client_id is null and r.niche_node_id is not null and private.node_within(r.niche_node_id, t.niche_node_id)))
    ) then
      v_short := v_short + 1;
      perform public.raise_alert(
        'topic_shortage', 'Faltam temas para a próxima pauta', 'topic_shortage:' || r.client_id || ':' || r.product,
        'warning', r.display_name || ' · ' || r.product::text || ': ' || r.needed || ' vaga(s) sem tema e a fila mais a reserva não cobrem.',
        r.client_id);
    end if;
  end loop;

  -- Fecha o que deixou de valer.
  with fechados as (
    update public.alerts a
       set status = 'resolved', resolved_at = p_now, resolution = 'Resolvido automaticamente'
     where a.status = 'open'
       and (
         (a.kind = 'topic_missing' and not exists (
            select 1 from public.content_pieces p where p.id = a.piece_id and p.state = 'planned' and p.topic_id is null))
         or (a.kind = 'topic_shortage' and not exists (
            select 1 from public.content_pieces p
              join public.content_slots s on s.id = p.slot_id
             where p.client_id = a.client_id and p.state = 'planned' and p.topic_id is null
               and s.status = 'active' and s.topic_due_at <= p_now + v_warn))
       )
    returning 1
  )
  select count(*) into v_resolved from fechados;

  return jsonb_build_object('from_queue', v_from_queue, 'from_reserve', v_from_reserve,
                            'missing', v_missing, 'shortage', v_short, 'resolved', v_resolved, 'at', p_now);
end;
$$;
revoke all on function public.run_topic_autofill(timestamptz) from public, anon;
grant execute on function public.run_topic_autofill(timestamptz) to authenticated, service_role;

-- Quadro da semana passa a mostrar o tema reservado.
create or replace view public.slot_board
with (security_invoker = true)
as
select
  s.id as slot_id,
  s.client_id,
  c.display_name as client_name,
  c.timezone,
  c.status as client_status,
  s.client_product_id,
  s.product,
  s.cycle_id,
  s.kind,
  s.position,
  s.status as slot_status,
  s.week_start,
  s.publish_on,
  s.topic_due_at,
  s.scripts_due_at,
  s.delivery_at,
  s.title,
  s.notes,
  s.rescheduled_from,
  p.id as piece_id,
  p.state,
  p.substep,
  p.origin,
  p.topic_title,
  p.needs_owner_reason,
  p.state_changed_at,
  coalesce(cy.is_locked, false) as week_locked,
  (s.status = 'active' and now() >= s.delivery_at
    and coalesce(p.state::text, 'planned') not in ('final_approved', 'delivered', 'published', 'completed', 'cancelled')
  ) as is_pending,
  (s.status = 'active' and now() >= s.scripts_due_at
    and coalesce(p.state::text, 'planned') in ('planned', 'topic_ready', 'script_generating', 'awaiting_script_approval')
  ) as script_overdue,
  p.topic_id
from public.content_slots s
join public.clients c on c.id = s.client_id
left join public.weekly_cycles cy on cy.id = s.cycle_id
left join public.content_pieces p on p.slot_id = s.id and p.state <> 'cancelled';

-- Segurança e auditoria.
alter table public.client_materials enable row level security;
alter table public.topic_bank enable row level security;
alter table public.piece_sources enable row level security;
create policy client_materials_owner on public.client_materials for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy topic_bank_owner on public.topic_bank for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy piece_sources_owner on public.piece_sources for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

do $$
declare
  t text;
begin
  foreach t in array array['client_materials', 'topic_bank', 'piece_sources'] loop
    execute format('create trigger %I after insert or update or delete on public.%I
                    for each row execute function private.audit_row()', t || '_audit', t);
  end loop;
end;
$$;

insert into public.app_settings (key, value, description) values
  ('topic.reuse_weeks', '4', 'Semanas até um tema usado poder voltar ao mesmo cliente')
on conflict (key) do nothing;
