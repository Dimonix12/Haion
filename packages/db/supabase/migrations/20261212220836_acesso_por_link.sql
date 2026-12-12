-- Acesso por link (decisão do Rubens: o painel é só dele e não pede login).
-- O painel fala com o banco pelo servidor, com a chave secreta (nunca no navegador),
-- e manda o cabeçalho x-haion-ator: dono. A auditoria passa a registrar essas ações
-- como do dono; os trabalhos agendados (mesma chave, sem o cabeçalho) seguem como sistema.
-- O login do Supabase (app_owners, is_owner, RLS) continua valendo para quando houver outras pessoas.

create or replace function private.actor_kind()
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when (select auth.uid()) is not null then 'owner'
    when (select auth.role()) = 'service_role'
      and coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-haion-ator', '') = 'dono'
      then 'owner'
    else 'system'
  end;
$$;
revoke all on function private.actor_kind() from public;
grant execute on function private.actor_kind() to authenticated, service_role;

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
  values (v_actor, private.actor_kind(),
          lower(tg_op), tg_table_name, v_entity_id, v_client, v_changes);
  return null;
end;
$$;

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
  values (v_actor, private.actor_kind(),
          p_action, p_entity, p_entity_id, p_client_id, p_context)
  returning id into v_id;
  return v_id;
end;
$$;
