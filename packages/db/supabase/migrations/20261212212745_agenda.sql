-- Haion, etapa 1: cadência, ciclos semanais, vagas e peças (seções 6 e 16).

create type public.slot_kind as enum ('cadence', 'extra', 'manual');
create type public.slot_status as enum ('active', 'skipped', 'cancelled');
create type public.piece_origin as enum ('cadence', 'extra', 'manual');
create type public.piece_state as enum (
  'planned',
  'topic_ready',
  'script_generating',
  'awaiting_script_approval',
  'script_approved',
  'production_queued',
  'production_in_progress',
  'awaiting_final_approval',
  'final_approved',
  'delivered',
  'published',
  'completed',
  'paused',
  'failed',
  'needs_owner',
  'cancelled'
);
create type public.production_substep as enum ('voice', 'audio_check', 'avatar', 'editing', 'checking', 'repair', 'artwork');

create or replace function private.valid_weekdays(p smallint[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(bool_and(d between 1 and 7), true) from unnest(p) as d;
$$;

-- Preenche client_id e product a partir de client_product_id, para a linha nunca divergir do produto.
create or replace function private.fill_from_client_product()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_client uuid;
  v_product public.product_kind;
begin
  select client_id, product into v_client, v_product
    from public.client_products where id = new.client_product_id;
  if v_client is null then
    raise exception 'Produto do cliente não existe';
  end if;
  new.client_id := v_client;
  if tg_table_name <> 'cadence_rules' then
    new.product := v_product;
  end if;
  return new;
end;
$$;

-- Regra fixa de cadência por produto do cliente (dia 1 = segunda ... 7 = domingo, no fuso do cliente).
create table public.cadence_rules (
  client_product_id uuid primary key references public.client_products (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  pieces_per_week smallint not null check (pieces_per_week between 0 and 14),
  publish_weekdays smallint[] check (publish_weekdays is null or private.valid_weekdays(publish_weekdays)),
  scripts_due_weekday smallint not null default 4 check (scripts_due_weekday between 1 and 7),
  scripts_due_time time not null default '09:00',
  delivery_weekday smallint not null default 1 check (delivery_weekday between 1 and 7),
  delivery_time time not null default '12:00',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cadence_rules_client on public.cadence_rules (client_id);
create trigger cadence_rules_fill before insert or update of client_product_id on public.cadence_rules
  for each row execute function private.fill_from_client_product();
create trigger cadence_rules_touch before update on public.cadence_rules
  for each row execute function private.touch_updated_at();

-- Semana de cada produto do cliente. week_start = segunda-feira da semana da entrega, no fuso do cliente.
create table public.weekly_cycles (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  client_product_id uuid not null references public.client_products (id) on delete cascade,
  product public.product_kind not null,
  week_start date not null check (extract(isodow from week_start) = 1),
  topic_due_at timestamptz not null,
  scripts_due_at timestamptz not null,
  delivery_at timestamptz not null,
  pieces_planned smallint not null check (pieces_planned between 0 and 14),
  publish_weekdays smallint[] not null default '{}' check (private.valid_weekdays(publish_weekdays)),
  is_locked boolean not null default false,
  is_custom boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_product_id, week_start),
  constraint weekly_cycles_order check (topic_due_at <= scripts_due_at and scripts_due_at < delivery_at)
);
create index weekly_cycles_client_week on public.weekly_cycles (client_id, week_start);
create trigger weekly_cycles_fill before insert or update of client_product_id on public.weekly_cycles
  for each row execute function private.fill_from_client_product();
create trigger weekly_cycles_touch before update on public.weekly_cycles
  for each row execute function private.touch_updated_at();

-- Vaga: uma peça futura de um produto, com a entrega (D) do cliente.
create table public.content_slots (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  client_product_id uuid not null references public.client_products (id) on delete cascade,
  product public.product_kind not null,
  cycle_id uuid references public.weekly_cycles (id) on delete restrict,
  kind public.slot_kind not null,
  position smallint,
  status public.slot_status not null default 'active',
  week_start date not null check (extract(isodow from week_start) = 1),
  publish_on date not null,
  topic_due_at timestamptz not null,
  scripts_due_at timestamptz not null,
  delivery_at timestamptz not null,
  title text,
  notes text,
  rescheduled_from timestamptz,
  status_reason text,
  status_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint content_slots_cadence_shape check (
    (kind = 'cadence' and cycle_id is not null and position is not null and position >= 1)
    or (kind <> 'cadence' and position is null)
  ),
  constraint content_slots_order check (topic_due_at <= scripts_due_at and scripts_due_at < delivery_at)
);
create unique index content_slots_cycle_position on public.content_slots (cycle_id, position)
  where kind = 'cadence' and status <> 'cancelled';
create index content_slots_client_week on public.content_slots (client_id, week_start);
create index content_slots_week on public.content_slots (week_start);
create index content_slots_delivery on public.content_slots (delivery_at) where status = 'active';
create trigger content_slots_fill before insert or update of client_product_id on public.content_slots
  for each row execute function private.fill_from_client_product();
create trigger content_slots_touch before update on public.content_slots
  for each row execute function private.touch_updated_at();

-- Peça: pertence a um cliente e a uma vaga; uma vaga tem no máximo uma peça ativa.
create table public.content_pieces (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  slot_id uuid not null references public.content_slots (id) on delete restrict,
  product public.product_kind not null,
  origin public.piece_origin not null,
  state public.piece_state not null default 'planned',
  substep public.production_substep,
  paused_from public.piece_state,
  topic_title text,
  needs_owner_reason text,
  state_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint content_pieces_substep check (substep is null or state = 'production_in_progress')
);
create unique index content_pieces_one_active_per_slot on public.content_pieces (slot_id)
  where state <> 'cancelled';
create index content_pieces_client_state on public.content_pieces (client_id, state);
create trigger content_pieces_touch before update on public.content_pieces
  for each row execute function private.touch_updated_at();

-- Histórico de estados: o estado da peça pode ser reconstruído por aqui.
create table public.piece_events (
  id bigint generated always as identity primary key,
  piece_id uuid not null references public.content_pieces (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  from_state public.piece_state,
  to_state public.piece_state not null,
  from_substep public.production_substep,
  to_substep public.production_substep,
  reason text,
  actor_id uuid,
  at timestamptz not null default now()
);
create index piece_events_piece on public.piece_events (piece_id, at);

-- Transições permitidas (seção 16). Publicada não volta; concluída e cancelada são finais.
create or replace function private.piece_transition_allowed(p_from public.piece_state, p_to public.piece_state)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p_from = p_to then true
    when p_from in ('completed', 'cancelled') then false
    when p_from = 'published' then p_to = 'completed'
    -- laterais e volta de tema: valem de qualquer estado ainda não publicado
    when p_to in ('cancelled', 'paused', 'needs_owner', 'failed', 'topic_ready', 'planned') then true
    else (p_from, p_to) in (
      ('topic_ready', 'script_generating'),
      ('planned', 'script_generating'),
      ('script_generating', 'awaiting_script_approval'),
      ('awaiting_script_approval', 'script_approved'),
      ('awaiting_script_approval', 'script_generating'),
      ('script_approved', 'production_queued'),
      ('script_approved', 'awaiting_script_approval'),
      ('production_queued', 'production_in_progress'),
      ('production_queued', 'script_approved'),
      ('production_queued', 'awaiting_script_approval'),
      ('production_in_progress', 'awaiting_final_approval'),
      ('production_in_progress', 'awaiting_script_approval'),
      ('awaiting_final_approval', 'final_approved'),
      ('awaiting_final_approval', 'production_in_progress'),
      ('awaiting_final_approval', 'awaiting_script_approval'),
      ('final_approved', 'delivered'),
      ('final_approved', 'published'),
      ('final_approved', 'production_in_progress'),
      ('final_approved', 'awaiting_script_approval'),
      ('delivered', 'published'),
      ('delivered', 'production_in_progress'),
      ('delivered', 'awaiting_script_approval'),
      ('failed', 'script_generating'),
      ('failed', 'script_approved'),
      ('failed', 'production_queued'),
      ('failed', 'production_in_progress'),
      ('needs_owner', 'script_generating'),
      ('needs_owner', 'awaiting_script_approval'),
      ('needs_owner', 'script_approved'),
      ('needs_owner', 'production_queued'),
      ('needs_owner', 'production_in_progress'),
      ('needs_owner', 'awaiting_final_approval')
    )
  end;
$$;

create or replace function private.content_pieces_before()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    select client_id, product into new.client_id, new.product
      from public.content_slots where id = new.slot_id;
    if new.client_id is null then
      raise exception 'Vaga não existe';
    end if;
    new.state_changed_at := now();
    return new;
  end if;

  if new.slot_id <> old.slot_id then
    raise exception 'A peça não muda de vaga: crie uma peça nova';
  end if;

  if new.state is distinct from old.state then
    if old.state = 'paused' and new.state not in ('cancelled', 'paused') then
      if new.state is distinct from old.paused_from then
        raise exception 'Peça pausada só volta para o estado em que estava (%)', old.paused_from;
      end if;
      new.paused_from := null;
    elsif not private.piece_transition_allowed(old.state, new.state) then
      raise exception 'Transição de peça não permitida: % -> %', old.state, new.state;
    end if;
    if new.state = 'paused' then
      new.paused_from := old.state;
    end if;
    if new.state <> 'production_in_progress' then
      new.substep := null;
    end if;
    if new.state <> 'needs_owner' then
      new.needs_owner_reason := null;
    end if;
    new.state_changed_at := now();
  end if;
  return new;
end;
$$;
create trigger content_pieces_before before insert or update on public.content_pieces
  for each row execute function private.content_pieces_before();

create or replace function private.content_pieces_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.state is distinct from old.state or new.substep is distinct from old.substep then
    insert into public.piece_events (piece_id, client_id, from_state, to_state, from_substep, to_substep, reason, actor_id)
    values (
      new.id, new.client_id,
      case when tg_op = 'UPDATE' then old.state end, new.state,
      case when tg_op = 'UPDATE' then old.substep end, new.substep,
      new.needs_owner_reason,
      (select auth.uid())
    );
  end if;
  return null;
end;
$$;
create trigger content_pieces_log after insert or update on public.content_pieces
  for each row execute function private.content_pieces_log();

-- Toda vaga nova nasce com a sua peça "planejada".
create or replace function private.content_slots_after_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'active' then
    insert into public.content_pieces (slot_id, client_id, product, origin)
    values (new.id, new.client_id, new.product, new.kind::text::public.piece_origin);
  end if;
  return null;
end;
$$;
create trigger content_slots_after_insert after insert on public.content_slots
  for each row execute function private.content_slots_after_insert();

-- Vaga pulada ou cancelada cancela a peça ativa dela. Vaga com peça publicada não sai.
create or replace function private.content_slots_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if old.status <> 'active' and new.status = 'active' then
      raise exception 'Vaga pulada ou cancelada não volta: crie uma vaga extra';
    end if;
    if exists (
      select 1 from public.content_pieces
       where slot_id = new.id and state in ('published', 'completed')
    ) then
      raise exception 'Vaga com peça publicada não pode ser pulada nem cancelada';
    end if;
    new.status_changed_at := now();
    update public.content_pieces set state = 'cancelled'
     where slot_id = new.id and state <> 'cancelled';
  end if;
  return new;
end;
$$;
create trigger content_slots_status before update of status on public.content_slots
  for each row execute function private.content_slots_status();

-- Cancela vagas da cadência cuja peça ainda não começou (planejada ou com tema). Devolve as canceladas.
create or replace function public.cancel_unstarted_slots(p_slot_ids uuid[], p_reason text default null)
returns setof uuid
language plpgsql
set search_path = ''
as $$
begin
  return query
  with alvo as (
    select s.id
      from public.content_slots s
     where s.id = any (p_slot_ids)
       and s.status = 'active'
       and not exists (
         select 1 from public.content_pieces p
          where p.slot_id = s.id
            and p.state not in ('planned', 'topic_ready', 'cancelled')
            and not (p.state = 'paused' and p.paused_from in ('planned', 'topic_ready'))
       )
     for update
  )
  update public.content_slots s
     set status = 'cancelled', status_reason = coalesce(p_reason, 'Mudança de cadência')
    from alvo
   where s.id = alvo.id
  returning s.id;
end;
$$;

-- Peça manual ocupando uma vaga: a automática sai, a manual entra na mesma vaga.
-- (O tema que sai volta para o topo da lista na etapa 2, quando a lista de temas existir.)
create or replace function public.occupy_slot_with_manual(p_slot_id uuid, p_title text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_piece uuid;
  v_slot public.content_slots;
begin
  select * into v_slot from public.content_slots where id = p_slot_id for update;
  if v_slot.id is null or v_slot.status <> 'active' then
    raise exception 'Vaga não está ativa';
  end if;
  if exists (select 1 from public.content_pieces where slot_id = p_slot_id and state in ('published', 'completed')) then
    raise exception 'Vaga já tem peça publicada';
  end if;
  update public.content_pieces set state = 'cancelled'
   where slot_id = p_slot_id and state <> 'cancelled';
  insert into public.content_pieces (slot_id, client_id, product, origin, topic_title, state)
  values (p_slot_id, v_slot.client_id, v_slot.product, 'manual', nullif(trim(p_title), ''),
          (case when nullif(trim(p_title), '') is null then 'planned' else 'topic_ready' end)::public.piece_state)
  returning id into v_piece;
  return v_piece;
end;
$$;

-- Cliente pausado: nada novo começa (peças paradas viram "paused"); produção em andamento termina.
-- Cliente reativado: peças voltam para onde estavam. Cliente cancelado: cancela a fila.
create or replace function private.clients_status_effects()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = old.status then
    return null;
  end if;
  if new.status = 'paused' then
    update public.content_pieces
       set state = 'paused'
     where client_id = new.id
       and state in ('planned', 'topic_ready', 'awaiting_script_approval', 'script_approved', 'production_queued');
  elsif old.status = 'paused' and new.status in ('active', 'onboarding') then
    update public.content_pieces
       set state = paused_from
     where client_id = new.id and state = 'paused' and paused_from is not null;
  end if;
  if new.status = 'cancelled' then
    update public.content_slots s
       set status = 'cancelled', status_reason = 'Cliente cancelado'
     where s.client_id = new.id
       and s.status = 'active'
       and not exists (
         select 1 from public.content_pieces p
          where p.slot_id = s.id
            and p.state in ('final_approved', 'delivered', 'published', 'completed')
       );
    update public.client_products set status = 'paused' where client_id = new.id and status <> 'paused';
  end if;
  return null;
end;
$$;
create trigger clients_status_effects after update of status on public.clients
  for each row execute function private.clients_status_effects();

-- Quadro de vagas com a marca calculada "pendente" (não é estado gravado).
create view public.slot_board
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
  ) as script_overdue
from public.content_slots s
join public.clients c on c.id = s.client_id
left join public.weekly_cycles cy on cy.id = s.cycle_id
left join public.content_pieces p on p.slot_id = s.id and p.state <> 'cancelled';

-- RLS
alter table public.cadence_rules enable row level security;
alter table public.weekly_cycles enable row level security;
alter table public.content_slots enable row level security;
alter table public.content_pieces enable row level security;
alter table public.piece_events enable row level security;

create policy cadence_rules_owner on public.cadence_rules for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy weekly_cycles_owner on public.weekly_cycles for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy content_slots_owner on public.content_slots for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy content_pieces_owner on public.content_pieces for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
-- Histórico: só leitura (gravado por gatilho).
create policy piece_events_owner_read on public.piece_events for select to authenticated
  using ((select private.is_owner()));
revoke insert, update, delete on public.piece_events from authenticated;
