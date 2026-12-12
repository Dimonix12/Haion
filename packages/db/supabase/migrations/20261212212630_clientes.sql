-- Haion, etapa 1: nichos, clientes, ficha, produtos e redes.

create type public.client_status as enum ('onboarding', 'active', 'paused', 'cancelled');
create type public.product_kind as enum ('duo', 'editorial');
create type public.product_status as enum ('onboarding', 'active', 'paused');
create type public.channel_platform as enum ('instagram', 'tiktok', 'linkedin');
create type public.niche_level as enum ('global', 'area', 'profession', 'specialty');

create or replace function private.slugify(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select trim(both '-' from regexp_replace(
    translate(lower(coalesce(p, '')),
      'áàâãäéèêëíìîïóòôõöúùûüçñ',
      'aaaaaeeeeiiiiooooouuuucn'),
    '[^a-z0-9]+', '-', 'g'));
$$;

-- Árvore de nichos (seção 8.1): global > área > profissão > especialidade.
create table public.niche_nodes (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.niche_nodes (id) on delete restrict,
  level public.niche_level not null,
  name text not null check (length(trim(name)) > 0),
  slug text not null,
  cbo_code text,
  created_at timestamptz not null default now(),
  constraint niche_nodes_parent_level check (
    (level = 'global' and parent_id is null) or (level <> 'global' and parent_id is not null)
  )
);
create unique index niche_nodes_unique_child on public.niche_nodes (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), slug);
create index niche_nodes_parent on public.niche_nodes (parent_id);

create or replace function private.niche_set_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.slug := private.slugify(new.name);
  return new;
end;
$$;
create trigger niche_nodes_slug before insert or update of name on public.niche_nodes
  for each row execute function private.niche_set_slug();

-- Esqueleto inicial. Profissões e especialidades novas nascem no cadastro do cliente.
with g as (
  insert into public.niche_nodes (level, name) values ('global', 'Global') returning id
), a as (
  insert into public.niche_nodes (parent_id, level, name)
  select g.id, 'area', x.name from g, (values ('Direito'), ('Saúde'), ('Engenharia')) as x(name)
  returning id, name
)
insert into public.niche_nodes (parent_id, level, name)
select a.id, 'profession', p.name
from a join (values
  ('Direito', 'Advogado'),
  ('Saúde', 'Médico'),
  ('Saúde', 'Dentista'),
  ('Saúde', 'Psicólogo'),
  ('Saúde', 'Nutricionista'),
  ('Saúde', 'Fisioterapeuta'),
  ('Engenharia', 'Engenheiro civil')
) as p(area, name) on p.area = a.name;

-- Acha ou cria o caminho área > profissão > especialidade e devolve o nó mais fundo.
-- Especialidade vazia ou "geral" devolve o nó da profissão.
create or replace function public.ensure_niche_path(p_area_id uuid, p_profession text, p_specialty text default null)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_prof uuid;
  v_spec uuid;
  v_spec_slug text := private.slugify(p_specialty);
begin
  if not exists (select 1 from public.niche_nodes where id = p_area_id and level = 'area') then
    raise exception 'Área de nicho inválida';
  end if;
  if coalesce(trim(p_profession), '') = '' then
    raise exception 'Profissão é obrigatória';
  end if;

  select id into v_prof from public.niche_nodes
   where parent_id = p_area_id and slug = private.slugify(p_profession);
  if v_prof is null then
    insert into public.niche_nodes (parent_id, level, name)
    values (p_area_id, 'profession', trim(p_profession))
    on conflict do nothing
    returning id into v_prof;
    if v_prof is null then
      select id into v_prof from public.niche_nodes
       where parent_id = p_area_id and slug = private.slugify(p_profession);
    end if;
  end if;

  if v_spec_slug = '' or v_spec_slug = 'geral' then
    return v_prof;
  end if;

  select id into v_spec from public.niche_nodes where parent_id = v_prof and slug = v_spec_slug;
  if v_spec is null then
    insert into public.niche_nodes (parent_id, level, name)
    values (v_prof, 'specialty', trim(p_specialty))
    on conflict do nothing
    returning id into v_spec;
    if v_spec is null then
      select id into v_spec from public.niche_nodes where parent_id = v_prof and slug = v_spec_slug;
    end if;
  end if;
  return v_spec;
end;
$$;

-- Cliente (seção 5).
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  display_name text not null check (length(trim(display_name)) > 0),
  whatsapp text,
  email text,
  city text,
  state text check (state is null or state ~ '^[A-Z]{2}$'),
  plan text,
  start_date date not null default current_date,
  contract_end_date date,
  timezone text not null default 'America/Sao_Paulo',
  status public.client_status not null default 'onboarding',
  niche_node_id uuid references public.niche_nodes (id) on delete restrict,
  profession text,
  specialty text not null default 'geral',
  status_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clients_contract_dates check (contract_end_date is null or contract_end_date >= start_date)
);
create index clients_status on public.clients (status);
create index clients_niche on public.clients (niche_node_id);

create or replace function private.clients_validate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_valid_timezone(new.timezone) then
    raise exception 'Fuso inválido: %', new.timezone;
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    new.status_changed_at := now();
    if old.status = 'cancelled' then
      raise exception 'Cliente cancelado não volta: cadastre de novo';
    end if;
  end if;
  return new;
end;
$$;
create trigger clients_validate before insert or update on public.clients
  for each row execute function private.clients_validate();
create trigger clients_touch before update on public.clients
  for each row execute function private.touch_updated_at();

create or replace function private.all_hex_colors(p text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(bool_and(c ~ '^#[0-9A-Fa-f]{6}$'), true) from unnest(p) as c;
$$;

-- Ficha do cliente: nicho, voz, conselho, marca.
create table public.client_profiles (
  client_id uuid primary key references public.clients (id) on delete cascade,
  audience text,
  words_used text[] not null default '{}',
  words_avoided text[] not null default '{}',
  council text,
  council_rules text,
  admired_competitors text[] not null default '{}',
  accepts_news boolean not null default true,
  voice_notes text,
  forbidden_topics text[] not null default '{}',
  default_cta text,
  brand_colors text[] not null default '{}',
  brand_fonts text[] not null default '{}',
  has_logo boolean not null default false,
  logo_in_video boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint client_profiles_colors check (private.all_hex_colors(brand_colors))
);
create trigger client_profiles_touch before update on public.client_profiles
  for each row execute function private.touch_updated_at();

-- Produtos contratados (Duo e/ou Editorial).
create table public.client_products (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  product public.product_kind not null,
  status public.product_status not null default 'onboarding',
  script_adjust_rounds smallint not null default 1 check (script_adjust_rounds between 0 and 10),
  final_adjust_rounds smallint not null default 1 check (final_adjust_rounds between 0 and 10),
  monthly_cost_cap_brl numeric(12, 2) check (monthly_cost_cap_brl is null or monthly_cost_cap_brl >= 0),
  editorial_networks public.channel_platform[] not null default '{}',
  direction_summary text,
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, product),
  constraint client_products_editorial_networks check (
    editorial_networks <@ array['linkedin', 'instagram']::public.channel_platform[]
    and (product = 'editorial' or cardinality(editorial_networks) = 0)
  )
);
create index client_products_client on public.client_products (client_id);

-- O Duo só fica ativo depois do consentimento na HeyGen, do clone aprovado no vídeo de teste
-- e dos testes de fornecedor (seção 5). Esses registros chegam na etapa 4; até lá, nunca.
create or replace function private.duo_ready(p_client_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select false;
$$;

create or replace function private.client_products_validate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status <> 'active') then
    if new.product = 'duo' and not private.duo_ready(new.client_id) then
      raise exception 'O Duo só fica ativo depois do consentimento na HeyGen, do clone aprovado no vídeo de teste e dos testes de fornecedor';
    end if;
    new.activated_at := coalesce(new.activated_at, now());
  end if;
  if new.product = 'editorial' and new.status = 'active' and cardinality(new.editorial_networks) = 0 then
    raise exception 'Editorial ativo precisa de pelo menos uma rede (LinkedIn ou Instagram)';
  end if;
  return new;
end;
$$;
create trigger client_products_validate before insert or update on public.client_products
  for each row execute function private.client_products_validate();
create trigger client_products_touch before update on public.client_products
  for each row execute function private.touch_updated_at();

-- Redes do cliente.
create table public.client_channels (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  platform public.channel_platform not null,
  handle text not null check (handle ~ '^[a-z0-9._-]{1,100}$'),
  profile_url text,
  meta_connected boolean not null default false,
  meta_connected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, platform),
  unique (platform, handle),
  constraint client_channels_meta_only_instagram check (platform = 'instagram' or not meta_connected)
);

create or replace function private.client_channels_normalize()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.handle := lower(regexp_replace(trim(new.handle), '^@+', ''));
  if new.meta_connected and (tg_op = 'INSERT' or not old.meta_connected) then
    new.meta_connected_at := now();
  elsif not new.meta_connected then
    new.meta_connected_at := null;
  end if;
  return new;
end;
$$;
create trigger client_channels_normalize before insert or update on public.client_channels
  for each row execute function private.client_channels_normalize();
create trigger client_channels_touch before update on public.client_channels
  for each row execute function private.touch_updated_at();

-- RLS: tudo só para o dono.
alter table public.niche_nodes enable row level security;
alter table public.clients enable row level security;
alter table public.client_profiles enable row level security;
alter table public.client_products enable row level security;
alter table public.client_channels enable row level security;

create policy niche_nodes_owner on public.niche_nodes for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy clients_owner on public.clients for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy client_profiles_owner on public.client_profiles for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy client_products_owner on public.client_products for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy client_channels_owner on public.client_channels for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
