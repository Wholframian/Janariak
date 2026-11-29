-- =====================================================================
-- Janariak · 0001 · Esquema base
-- Hogares, catálogo de ingredientes, recetas, listas y despensa.
-- =====================================================================

create extension if not exists pg_trgm  with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create type public.member_role       as enum ('owner', 'member');
create type public.unit_kind         as enum ('mass', 'volume', 'count', 'other');
create type public.recipe_visibility as enum ('private', 'household', 'public');
create type public.difficulty        as enum ('easy', 'medium', 'hard');

-- Normaliza nombres: minúsculas, sin acentos, espacios simples
create or replace function public.normalize_name(t text)
returns text language sql immutable parallel safe set search_path = '' as $$
  select lower(regexp_replace(
    extensions.unaccent('extensions.unaccent'::regdictionary, trim(t)), '\s+', ' ', 'g'))
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

-- ---------------------------------------------------------------------
-- Usuarios y hogares
-- ---------------------------------------------------------------------
create table public.profiles (
  id                   uuid primary key references auth.users(id) on delete cascade,
  display_name         text not null default '',
  avatar_url           text,
  locale               text not null default 'es-ES',
  default_household_id uuid,
  created_at           timestamptz not null default now()
);

create table public.households (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now()
);

alter table public.profiles
  add constraint profiles_default_household_fk
  foreign key (default_household_id) references public.households(id) on delete set null;

create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  role         public.member_role not null default 'member',
  joined_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index household_members_user_idx on public.household_members(user_id);

create table public.household_invites (
  code         text primary key default encode(extensions.gen_random_bytes(6), 'hex'),
  household_id uuid not null references public.households(id) on delete cascade,
  created_by   uuid not null default auth.uid() references public.profiles(id),
  expires_at   timestamptz not null default now() + interval '7 days',
  used_by      uuid references public.profiles(id),
  used_at      timestamptz
);
create index household_invites_household_idx on public.household_invites(household_id);

-- ---------------------------------------------------------------------
-- Catálogo: categorías, unidades e ingredientes
-- ---------------------------------------------------------------------
create table public.categories (
  id         smallint generated always as identity primary key,
  slug       text not null unique,
  name       text not null,
  color      text not null,
  icon       text not null,
  sort_order smallint not null default 0
);

create table public.units (
  code    text primary key,
  name    text not null,
  kind    public.unit_kind not null,
  to_base numeric                     -- a g, ml o ud; null = no convertible
);

create table public.ingredients (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  name_norm    text generated always as (public.normalize_name(name)) stored,
  category_id  smallint not null references public.categories(id),
  default_unit text references public.units(code),
  icon         text,
  is_staple    boolean not null default false,   -- sal, agua, aceite: nunca "faltan"
  household_id uuid references public.households(id) on delete cascade, -- null = global
  created_at   timestamptz not null default now()
);
create unique index ingredients_scope_name_uq on public.ingredients
  (coalesce(household_id, '00000000-0000-0000-0000-000000000000'::uuid), name_norm);
create index ingredients_name_trgm on public.ingredients
  using gin (name_norm extensions.gin_trgm_ops);
create index ingredients_category_idx on public.ingredients(category_id);

create table public.ingredient_aliases (
  ingredient_id uuid not null references public.ingredients(id) on delete cascade,
  alias         text not null,
  alias_norm    text generated always as (public.normalize_name(alias)) stored,
  primary key (ingredient_id, alias_norm)
);
create index ingredient_aliases_trgm on public.ingredient_aliases
  using gin (alias_norm extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------
-- Recetas y pasos
-- ---------------------------------------------------------------------
create table public.recipes (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  household_id uuid references public.households(id) on delete set null,
  visibility   public.recipe_visibility not null default 'household',
  title        text not null,
  description  text,
  image_path   text,
  servings     smallint not null default 4 check (servings > 0),
  prep_minutes smallint check (prep_minutes >= 0),
  cook_minutes smallint check (cook_minutes >= 0),
  difficulty   public.difficulty,
  tags         text[] not null default '{}',
  source_url   text,
  search       tsvector generated always as (
                 setweight(to_tsvector('spanish'::regconfig, coalesce(title, '')), 'A') ||
                 setweight(to_tsvector('spanish'::regconfig, coalesce(description, '')), 'B')
               ) stored,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint recipes_household_chk check (visibility <> 'household' or household_id is not null)
);
create index recipes_search_idx    on public.recipes using gin (search);
create index recipes_tags_idx      on public.recipes using gin (tags);
create index recipes_owner_idx     on public.recipes(owner_id);
create index recipes_household_idx on public.recipes(household_id);

create table public.recipe_ingredients (
  id            uuid primary key default gen_random_uuid(),
  recipe_id     uuid not null references public.recipes(id) on delete cascade,
  ingredient_id uuid not null references public.ingredients(id) on delete restrict,
  quantity      numeric(10,2) check (quantity > 0),  -- para recipes.servings; null = "al gusto"
  unit_code     text references public.units(code),
  preparation   text,
  group_name    text,
  is_optional   boolean not null default false,
  sort_order    smallint not null default 0
);
-- Índice clave de la dirección B (ingredientes -> recetas)
create index recipe_ingredients_ingredient_idx on public.recipe_ingredients(ingredient_id);
create index recipe_ingredients_recipe_idx     on public.recipe_ingredients(recipe_id, sort_order);

create table public.recipe_steps (
  id               uuid primary key default gen_random_uuid(),
  recipe_id        uuid not null references public.recipes(id) on delete cascade,
  position         smallint not null check (position > 0),
  title            text,
  instruction      text not null,
  duration_seconds integer check (duration_seconds > 0),
  temperature_c    smallint check (temperature_c between 0 and 300),
  speed            text,
  reverse_blade    boolean not null default false,
  technique        text,
  image_path       text,
  constraint recipe_steps_position_uq unique (recipe_id, position) deferrable initially deferred
);

create table public.step_ingredients (
  step_id              uuid not null references public.recipe_steps(id) on delete cascade,
  recipe_ingredient_id uuid not null references public.recipe_ingredients(id) on delete cascade,
  primary key (step_id, recipe_ingredient_id)
);
create index step_ingredients_ri_idx on public.step_ingredients(recipe_ingredient_id);

create table public.recipe_favorites (
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipe_id  uuid not null references public.recipes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);
create index recipe_favorites_recipe_idx on public.recipe_favorites(recipe_id);

create table public.cooking_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipe_id    uuid not null references public.recipes(id) on delete cascade,
  servings     smallint not null check (servings > 0),
  current_step smallint not null default 1,
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  updated_at   timestamptz not null default now()
);
create unique index cooking_sessions_active_uq
  on public.cooking_sessions(user_id, recipe_id) where finished_at is null;
create index cooking_sessions_recipe_idx on public.cooking_sessions(recipe_id);

-- ---------------------------------------------------------------------
-- Listas y despensa
-- ---------------------------------------------------------------------
create table public.lists (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name         text not null,
  emoji        text,
  is_default   boolean not null default false,
  created_by   uuid default auth.uid() references public.profiles(id) on delete set null,
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index lists_household_idx on public.lists(household_id) where archived_at is null;
create unique index lists_one_default_uq on public.lists(household_id) where is_default;

create table public.list_items (
  id            uuid primary key default gen_random_uuid(),
  list_id       uuid not null references public.lists(id) on delete cascade,
  ingredient_id uuid references public.ingredients(id) on delete restrict,
  custom_name   text,
  category_id   smallint references public.categories(id),
  quantity      numeric(10,2) check (quantity > 0),
  unit_code     text references public.units(code),
  note          text,
  is_checked    boolean not null default false,
  checked_at    timestamptz,
  checked_by    uuid references public.profiles(id) on delete set null,
  added_by      uuid default auth.uid() references public.profiles(id) on delete set null,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint list_items_name_chk check (ingredient_id is not null or custom_name is not null)
);
-- Un solo artículo pendiente por ingrediente y lista: lo que llega se fusiona
create unique index list_items_pending_uq on public.list_items(list_id, ingredient_id)
  where not is_checked and ingredient_id is not null;
create index list_items_list_idx on public.list_items(list_id, is_checked, sort_order);
create index list_items_ingredient_idx on public.list_items(ingredient_id);

create table public.list_item_sources (
  list_item_id uuid not null references public.list_items(id) on delete cascade,
  recipe_id    uuid not null references public.recipes(id) on delete cascade,
  servings     smallint not null,
  added_at     timestamptz not null default now(),
  primary key (list_item_id, recipe_id)
);
create index list_item_sources_recipe_idx on public.list_item_sources(recipe_id);

create table public.pantry_items (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  ingredient_id uuid not null references public.ingredients(id) on delete restrict,
  quantity      numeric(10,2) check (quantity >= 0),   -- null = "hay", sin medir
  unit_code     text references public.units(code),
  expires_on    date,
  updated_by    uuid default auth.uid() references public.profiles(id) on delete set null,
  updated_at    timestamptz not null default now(),
  unique (household_id, ingredient_id)
);
create index pantry_items_ingredient_idx on public.pantry_items(ingredient_id);

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------
create trigger lists_updated_at   before update on public.lists            for each row execute function public.set_updated_at();
create trigger list_items_updated_at before update on public.list_items    for each row execute function public.set_updated_at();
create trigger recipes_updated_at before update on public.recipes          for each row execute function public.set_updated_at();
create trigger pantry_updated_at  before update on public.pantry_items     for each row execute function public.set_updated_at();
create trigger cooking_updated_at before update on public.cooking_sessions for each row execute function public.set_updated_at();

-- Quien crea un hogar queda como propietario
create or replace function public.handle_new_household()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.household_members (household_id, user_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end $$;
create trigger on_household_created after insert on public.households
  for each row execute function public.handle_new_household();

-- Alta de usuario: perfil + hogar "Mi casa" + lista "Compra"
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_hid uuid;
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1), ''));
  insert into public.households (name, created_by) values ('Mi casa', new.id) returning id into v_hid;
  update public.profiles set default_household_id = v_hid where id = new.id;
  insert into public.lists (household_id, name, emoji, is_default, created_by)
  values (v_hid, 'Compra', '🛒', true, new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
