-- =====================================================================
-- Janariak · 0013 · Familia, tareas del hogar y puntos
-- - family_members: las personas del hogar, tengan cuenta o no (niños).
-- - chores: tareas con repetición (una vez, diaria, días de la semana,
--   cada N días) y puntos.
-- - chore_completions: quién hizo qué y cuándo (suma puntos).
-- - rewards / reward_redemptions: recompensas que se canjean con puntos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Personas de la familia
-- ---------------------------------------------------------------------
create table public.family_members (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id      uuid references public.profiles(id) on delete set null,
  name         text not null check (length(trim(name)) between 1 and 40),
  emoji        text not null default '🙂',
  color        text not null default '#4caf50',
  is_child     boolean not null default false,
  position     int not null default 0,
  archived     boolean not null default false,
  created_at   timestamptz not null default now(),
  unique (household_id, user_id)
);
create index family_members_household_idx on public.family_members(household_id);

-- Colores por orden de llegada (los mismos que usa la app en las listas)
create or replace function private.family_color(n int)
returns text language sql immutable set search_path = '' as $$
  select (array['#E8664A','#3B82C4','#9B59B6','#D4A017','#16A085','#C0397B'])[1 + (n % 6)]
$$;

-- Cada miembro con cuenta tiene su persona en la familia
create or replace function private.add_family_member_for_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  select count(*) into v_n from public.family_members where household_id = new.household_id;
  insert into public.family_members (household_id, user_id, name, color, position)
  select new.household_id, new.user_id,
         coalesce(nullif(trim(p.display_name), ''), 'Sin nombre'),
         private.family_color(v_n), v_n
    from public.profiles p where p.id = new.user_id
  on conflict (household_id, user_id) do update set archived = false;
  return new;
end $$;

create trigger household_members_family after insert on public.household_members
  for each row execute function private.add_family_member_for_user();

-- Quien deja el hogar queda archivado (se conservan sus puntos)
create or replace function private.archive_family_member_for_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.family_members set archived = true
   where household_id = old.household_id and user_id = old.user_id;
  return old;
end $$;

create trigger household_members_family_leave after delete on public.household_members
  for each row execute function private.archive_family_member_for_user();

-- Personas para los miembros que ya existen (por orden de llegada)
insert into public.family_members (household_id, user_id, name, color, position)
select m.household_id, m.user_id,
       coalesce(nullif(trim(p.display_name), ''), 'Sin nombre'),
       private.family_color((row_number() over w - 1)::int),
       (row_number() over w - 1)::int
  from public.household_members m
  join public.profiles p on p.id = m.user_id
window w as (partition by m.household_id order by m.joined_at, m.user_id)
on conflict (household_id, user_id) do nothing;

-- ---------------------------------------------------------------------
-- Tareas
-- ---------------------------------------------------------------------
create table public.chores (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title        text not null check (length(trim(title)) between 1 and 80),
  emoji        text not null default '🧹',
  points       int  not null default 10 check (points between 0 and 1000),
  -- Persona a la que le toca; null = cualquiera de la familia
  assignee_id  uuid references public.family_members(id) on delete set null,
  repeat_kind  text not null default 'daily'
               check (repeat_kind in ('once', 'daily', 'weekly', 'every_n')),
  -- Días de la semana ISO (1 = lunes … 7 = domingo) para 'weekly'
  weekdays     smallint[] not null default '{}',
  every_n_days int check (every_n_days between 2 and 365),
  start_date   date not null default current_date,
  archived     boolean not null default false,
  created_by   uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  check (repeat_kind <> 'weekly'  or cardinality(weekdays) > 0),
  check (repeat_kind <> 'every_n' or every_n_days is not null)
);
create index chores_household_idx on public.chores(household_id);

create table public.chore_completions (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  chore_id     uuid not null references public.chores(id) on delete cascade,
  member_id    uuid not null references public.family_members(id) on delete cascade,
  done_on      date not null default current_date,
  points       int  not null default 0,
  created_by   uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  unique (chore_id, done_on, member_id)
);
create index chore_completions_household_day_idx on public.chore_completions(household_id, done_on);
create index chore_completions_member_idx on public.chore_completions(member_id);

-- El hogar y los puntos de una tarea hecha salen de la tarea (no del cliente)
create or replace function private.chore_completion_defaults()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_chore public.chores;
begin
  select * into v_chore from public.chores where id = new.chore_id;
  new.household_id := v_chore.household_id;
  new.points := v_chore.points;
  if not exists (select 1 from public.family_members
                  where id = new.member_id and household_id = v_chore.household_id) then
    raise exception 'Esa persona no es de este hogar';
  end if;
  return new;
end $$;

create trigger chore_completions_defaults before insert on public.chore_completions
  for each row execute function private.chore_completion_defaults();

-- ---------------------------------------------------------------------
-- Recompensas
-- ---------------------------------------------------------------------
create table public.rewards (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title        text not null check (length(trim(title)) between 1 and 80),
  emoji        text not null default '🎁',
  cost         int  not null check (cost between 1 and 100000),
  archived     boolean not null default false,
  created_at   timestamptz not null default now()
);
create index rewards_household_idx on public.rewards(household_id);

create table public.reward_redemptions (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  reward_id    uuid references public.rewards(id) on delete set null,
  member_id    uuid not null references public.family_members(id) on delete cascade,
  title        text not null,
  cost         int  not null,
  created_by   uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index reward_redemptions_member_idx on public.reward_redemptions(member_id);

-- Puntos disponibles de cada persona
create or replace view public.family_points
with (security_invoker = true) as
select f.id as member_id, f.household_id,
       coalesce((select sum(c.points) from public.chore_completions c where c.member_id = f.id), 0)::int as earned,
       coalesce((select sum(r.cost)   from public.reward_redemptions r where r.member_id = f.id), 0)::int as spent
  from public.family_members f;

-- Canjear: comprueba que hay puntos suficientes
create or replace function public.redeem_reward(p_reward uuid, p_member uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_reward public.rewards; v_balance int; v_id uuid;
begin
  select * into v_reward from public.rewards where id = p_reward and not archived;
  if v_reward.id is null or not public.is_household_member(v_reward.household_id) then
    raise exception 'Recompensa no encontrada';
  end if;
  if not exists (select 1 from public.family_members
                  where id = p_member and household_id = v_reward.household_id) then
    raise exception 'Esa persona no es de este hogar';
  end if;
  perform 1 from public.family_members where id = p_member for update;
  select earned - spent into v_balance from public.family_points where member_id = p_member;
  if v_balance < v_reward.cost then
    raise exception 'No hay puntos suficientes (% de %)', v_balance, v_reward.cost;
  end if;
  insert into public.reward_redemptions (household_id, reward_id, member_id, title, cost)
  values (v_reward.household_id, v_reward.id, p_member, v_reward.title, v_reward.cost)
  returning id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------------
-- Seguridad: todo lo del hogar, para sus miembros
-- ---------------------------------------------------------------------
alter table public.family_members     enable row level security;
alter table public.chores             enable row level security;
alter table public.chore_completions  enable row level security;
alter table public.rewards            enable row level security;
alter table public.reward_redemptions enable row level security;

create policy family_members_all on public.family_members for all to authenticated
  using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy chores_all on public.chores for all to authenticated
  using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
-- household_id lo pone el trigger; la comprobación va sobre la tarea
create policy chore_completions_select on public.chore_completions for select to authenticated
  using (public.is_household_member(household_id));
create policy chore_completions_insert on public.chore_completions for insert to authenticated
  with check (public.is_household_member(household_id));
create policy chore_completions_delete on public.chore_completions for delete to authenticated
  using (public.is_household_member(household_id));
create policy rewards_all on public.rewards for all to authenticated
  using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
-- Los canjes solo se crean con redeem_reward; se pueden ver y deshacer
create policy reward_redemptions_select on public.reward_redemptions for select to authenticated
  using (public.is_household_member(household_id));
create policy reward_redemptions_delete on public.reward_redemptions for delete to authenticated
  using (public.is_household_member(household_id));

-- Permisos explícitos (los proyectos nuevos de Supabase no dan ninguno)
grant select, insert, update, delete on public.family_members, public.chores, public.rewards to authenticated;
grant select, insert, delete on public.chore_completions to authenticated;
grant select, delete on public.reward_redemptions to authenticated;
grant select on public.family_points to authenticated;
grant all on public.family_members, public.chores, public.chore_completions,
             public.rewards, public.reward_redemptions, public.family_points to service_role;
revoke execute on function public.redeem_reward(uuid, uuid) from public, anon;
grant  execute on function public.redeem_reward(uuid, uuid) to authenticated, service_role;

-- Tiempo real: la tabla semanal se actualiza en todos los móviles
alter publication supabase_realtime add table public.family_members, public.chores, public.chore_completions;
