-- Haion, etapa 1: registro de auditoria e alertas (seções 17.1, 19.3 e 20.1).

-- Auditoria: quem fez o quê, quando, em qual registro. Só cresce.
create table public.audit_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  actor_kind text not null check (actor_kind in ('owner', 'system')),
  action text not null check (length(action) > 0),
  entity text not null,
  entity_id text,
  client_id uuid,
  changes jsonb,
  context jsonb
);
comment on column public.audit_events.client_id is 'Sem chave estrangeira de propósito: o registro fica mesmo depois de o cliente ser apagado.';
create index audit_events_at on public.audit_events (at desc);
create index audit_events_entity on public.audit_events (entity, entity_id, at desc);
create index audit_events_client on public.audit_events (client_id, at desc);

create or replace function private.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_changes jsonb;
  v_actor uuid := (select auth.uid());
  v_entity_id text;
  v_client uuid;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(k, jsonb_build_object('de', v_old -> k, 'para', v_new -> k))
      into v_changes
      from jsonb_object_keys(v_new) as k
     where k not in ('updated_at', 'status_changed_at', 'state_changed_at')
       and (v_old -> k) is distinct from (v_new -> k);
    if v_changes is null then
      return null;
    end if;
  elsif tg_op = 'INSERT' then
    v_changes := v_new;
  else
    v_changes := v_old;
  end if;

  v_entity_id := coalesce(v_row ->> 'id', v_row ->> 'client_product_id', v_row ->> 'key', v_row ->> 'user_id', v_row ->> 'client_id');
  v_client := case
    when tg_table_name = 'clients' then (v_row ->> 'id')::uuid
    else nullif(v_row ->> 'client_id', '')::uuid
  end;

  insert into public.audit_events (actor_id, actor_kind, action, entity, entity_id, client_id, changes)
  values (v_actor, case when v_actor is null then 'system' else 'owner' end,
          lower(tg_op), tg_table_name, v_entity_id, v_client, v_changes);
  return null;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'app_owners', 'app_settings', 'niche_nodes', 'clients', 'client_profiles', 'client_products',
    'client_channels', 'cadence_rules', 'weekly_cycles', 'content_slots', 'content_pieces'
  ] loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function private.audit_row()',
      t || '_audit', t);
  end loop;
end;
$$;

-- Evento explícito (viu, baixou, aprovou...) gravado pelo painel ou pelos trabalhos.
create or replace function public.log_event(
  p_action text,
  p_entity text,
  p_entity_id text default null,
  p_client_id uuid default null,
  p_context jsonb default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_id bigint;
begin
  if not (private.is_owner() or (select auth.role()) = 'service_role') then
    raise exception 'Sem permissão';
  end if;
  insert into public.audit_events (actor_id, actor_kind, action, entity, entity_id, client_id, context)
  values (v_actor, case when v_actor is null then 'system' else 'owner' end,
          p_action, p_entity, p_entity_id, p_client_id, p_context)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.log_event(text, text, text, uuid, jsonb) from public, anon;
grant execute on function public.log_event(text, text, text, uuid, jsonb) to authenticated, service_role;

-- Alertas para o Rubens.
create type public.alert_severity as enum ('info', 'warning', 'critical');
create type public.alert_status as enum ('open', 'resolved');

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  severity public.alert_severity not null default 'warning',
  status public.alert_status not null default 'open',
  title text not null,
  body text,
  client_id uuid references public.clients (id) on delete cascade,
  slot_id uuid references public.content_slots (id) on delete cascade,
  piece_id uuid references public.content_pieces (id) on delete cascade,
  dedupe_key text not null,
  payload jsonb,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid,
  resolution text,
  constraint alerts_resolved_shape check ((status = 'resolved') = (resolved_at is not null))
);
create unique index alerts_open_dedupe on public.alerts (dedupe_key) where status = 'open';
create index alerts_open on public.alerts (created_at desc) where status = 'open';
create index alerts_client on public.alerts (client_id, created_at desc);
create trigger alerts_touch before update on public.alerts
  for each row execute function private.touch_updated_at();
create trigger alerts_audit after insert or update or delete on public.alerts
  for each row execute function private.audit_row();

-- Abre um alerta ou, se o mesmo já está aberto, só atualiza o texto e a hora em que foi visto.
create or replace function public.raise_alert(
  p_kind text,
  p_title text,
  p_dedupe_key text,
  p_severity public.alert_severity default 'warning',
  p_body text default null,
  p_client_id uuid default null,
  p_slot_id uuid default null,
  p_piece_id uuid default null,
  p_payload jsonb default null
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.alerts (kind, severity, title, body, client_id, slot_id, piece_id, dedupe_key, payload)
  values (p_kind, p_severity, p_title, p_body, p_client_id, p_slot_id, p_piece_id, p_dedupe_key, p_payload)
  on conflict (dedupe_key) where status = 'open'
  do update set title = excluded.title, body = excluded.body, severity = excluded.severity,
                payload = excluded.payload, last_seen_at = now()
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.resolve_alert(p_alert_id uuid, p_resolution text default null)
returns void
language sql
set search_path = ''
as $$
  update public.alerts
     set status = 'resolved', resolved_at = now(), resolved_by = (select auth.uid()),
         resolution = coalesce(nullif(trim(p_resolution), ''), 'Resolvido pelo Rubens')
   where id = p_alert_id and status = 'open';
$$;

-- Varredura de prazos e pendências (a cada 15 minutos pelo Trigger.dev; também pelo botão em Operação).
-- Só marca e avisa: nunca gera nada.
create or replace function public.run_deadline_sweep(p_now timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_warn interval := make_interval(hours => coalesce((private.setting('alerts.script_warn_hours'))::int, 24));
  v_near int := 0;
  v_late int := 0;
  v_pending int := 0;
  v_resolved int := 0;
begin
  if not (private.is_owner() or (select auth.role()) = 'service_role') then
    raise exception 'Sem permissão';
  end if;

  -- Roteiro esperando aprovação com o prazo dos roteiros chegando (1 dia antes) ou vencido.
  with r as (
    select public.raise_alert(
      case when p_now >= s.scripts_due_at then 'script_deadline_passed' else 'script_deadline_near' end,
      case when p_now >= s.scripts_due_at
        then 'Roteiro esperando aprovação passou do prazo'
        else 'Roteiro esperando aprovação: prazo em menos de 1 dia' end,
      case when p_now >= s.scripts_due_at then 'script_deadline_passed:' else 'script_deadline_near:' end || s.id,
      'warning',
      c.display_name || ' · ' || s.product::text || ' · entrega ' ||
        to_char(s.delivery_at at time zone c.timezone, 'DD/MM HH24:MI'),
      s.client_id, s.id, p.id,
      jsonb_build_object('scripts_due_at', s.scripts_due_at, 'delivery_at', s.delivery_at)
    ) as id, p_now >= s.scripts_due_at as late
    from public.content_slots s
    join public.content_pieces p on p.slot_id = s.id and p.state = 'awaiting_script_approval'
    join public.clients c on c.id = s.client_id
    where s.status = 'active' and p_now >= s.scripts_due_at - v_warn
  )
  select count(*) filter (where not late), count(*) filter (where late) into v_near, v_late from r;

  -- Vaga pendente: a entrega passou e a peça não foi aprovada.
  with r as (
    select public.raise_alert(
      'piece_pending',
      'Vaga pendente: entrega passou sem aprovação',
      'piece_pending:' || s.id,
      'warning',
      c.display_name || ' · ' || s.product::text || ' · entrega ' ||
        to_char(s.delivery_at at time zone c.timezone, 'DD/MM HH24:MI') || ' · etapa ' || p.state::text,
      s.client_id, s.id, p.id,
      jsonb_build_object('delivery_at', s.delivery_at, 'state', p.state)
    ) as id
    from public.content_slots s
    join public.content_pieces p on p.slot_id = s.id and p.state <> 'cancelled'
    join public.clients c on c.id = s.client_id
    where s.status = 'active' and p_now >= s.delivery_at
      and p.state not in ('final_approved', 'delivered', 'published', 'completed')
      and c.status <> 'cancelled'
  )
  select count(*) into v_pending from r;

  -- Fecha sozinho o que deixou de valer (aprovado, remarcado, pulado).
  with fechados as (
    update public.alerts a
       set status = 'resolved', resolved_at = p_now, resolution = 'Resolvido automaticamente'
     where a.status = 'open'
       and a.kind in ('script_deadline_near', 'script_deadline_passed', 'piece_pending')
       and not exists (
         select 1
           from public.content_slots s
           join public.content_pieces p on p.slot_id = s.id and p.state <> 'cancelled'
          where s.id = a.slot_id
            and s.status = 'active'
            and case a.kind
                  when 'script_deadline_near' then p.state = 'awaiting_script_approval'
                       and p_now >= s.scripts_due_at - v_warn and p_now < s.scripts_due_at
                  when 'script_deadline_passed' then p.state = 'awaiting_script_approval'
                       and p_now >= s.scripts_due_at
                  else p_now >= s.delivery_at
                       and p.state not in ('final_approved', 'delivered', 'published', 'completed')
                end
       )
    returning 1
  )
  select count(*) into v_resolved from fechados;

  return jsonb_build_object(
    'script_deadline_near', v_near,
    'script_deadline_passed', v_late,
    'piece_pending', v_pending,
    'resolved', v_resolved,
    'at', p_now
  );
end;
$$;
revoke all on function public.run_deadline_sweep(timestamptz) from public, anon;
grant execute on function public.run_deadline_sweep(timestamptz) to authenticated, service_role;

-- RLS
alter table public.audit_events enable row level security;
alter table public.alerts enable row level security;

create policy audit_events_owner_read on public.audit_events for select to authenticated
  using ((select private.is_owner()));
revoke insert, update, delete, truncate on public.audit_events from authenticated;

create policy alerts_owner on public.alerts for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
