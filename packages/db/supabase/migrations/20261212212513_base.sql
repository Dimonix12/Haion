-- Haion, etapa 1: base comum.
-- Dono único (Rubens), configuração editável e utilitários usados pelas outras migrações.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- Quem pode usar o painel. Só o Rubens na v1. A linha é inserida à mão
-- (select private.grant_owner('email')) depois que o usuário é criado no Supabase Auth.
create table public.app_owners (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on table public.app_owners is 'Usuários com acesso ao painel. Só o Rubens na v1.';

create or replace function private.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.app_owners o where o.user_id = (select auth.uid())
  );
$$;
revoke all on function private.is_owner() from public;
grant execute on function private.is_owner() to authenticated, service_role;

create or replace function private.grant_owner(p_email text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(p_email);
  if v_id is null then
    raise exception 'Usuário % não existe no Supabase Auth', p_email;
  end if;
  insert into public.app_owners (user_id) values (v_id) on conflict do nothing;
  return v_id;
end;
$$;
revoke all on function private.grant_owner(text) from public, anon, authenticated;

-- Atualiza updated_at em toda tabela que tiver a coluna.
create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Fuso válido (nome IANA conhecido pelo Postgres).
create or replace function private.is_valid_timezone(p_tz text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz);
$$;

-- Configuração editável no painel (Preferências). Todo número operacional mora aqui.
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  description text not null default '',
  updated_at timestamptz not null default now()
);
comment on table public.app_settings is 'Parâmetros operacionais editáveis no painel (prazos, limites, padrões).';

create trigger app_settings_touch before update on public.app_settings
  for each row execute function private.touch_updated_at();

create or replace function private.setting(p_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select value from public.app_settings where key = p_key;
$$;
revoke all on function private.setting(text) from public;
grant execute on function private.setting(text) to authenticated, service_role;

insert into public.app_settings (key, value, description) values
  ('clients.default_timezone', '"America/Sao_Paulo"', 'Fuso padrão de cliente novo'),
  ('clients.default_adjust_rounds', '{"script": 1, "video": 1}', 'Rodadas de ajuste incluídas por peça (roteiro e vídeo/artes)'),
  ('cadence.weeks_ahead', '3', 'Quantas semanas à frente a cadência mantém criadas'),
  ('cadence.change_alert_days', '5', 'Mudança de cadência a menos de N dias de uma entrega gera alerta'),
  ('cadence.default_duo', '{"pieces_per_week": 2, "scripts_due_weekday": 4, "scripts_due_time": "09:00", "delivery_weekday": 1, "delivery_time": "12:00"}', 'Cadência padrão do Duo (dia 1 = segunda ... 7 = domingo)'),
  ('cadence.default_editorial', '{"pieces_per_week": 2, "scripts_due_weekday": 4, "scripts_due_time": "09:00", "delivery_weekday": 1, "delivery_time": "12:00"}', 'Cadência padrão do Editorial ("Peças prontas até")'),
  ('topic.lead_days', '7', 'Tema é escolhido N dias antes da entrega (D menos N)'),
  ('topic.swap_warn_hours', '24', 'Trocar tema a menos de N horas da entrega avisa que deve atrasar'),
  ('alerts.script_warn_hours', '24', 'Aviso de roteiro esperando aprovação N horas antes do prazo dos roteiros'),
  ('script.duration_seconds', '{"min": 25, "max": 90}', 'Duração alvo do roteiro, ajustável por vaga'),
  ('costs.warn_ratio', '0.8', 'Fração do teto de custo que dispara aviso'),
  ('news.max_age_hours', '72', 'Idade máxima de notícia para entrar na pauta');

alter table public.app_owners enable row level security;
alter table public.app_settings enable row level security;

create policy app_owners_self_read on public.app_owners
  for select to authenticated using (user_id = (select auth.uid()));

create policy app_settings_owner_read on public.app_settings
  for select to authenticated using ((select private.is_owner()));
create policy app_settings_owner_write on public.app_settings
  for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));

-- O papel anon não lê nem escreve nada da Haion.
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon;
alter default privileges in schema public revoke all on sequences from anon;
