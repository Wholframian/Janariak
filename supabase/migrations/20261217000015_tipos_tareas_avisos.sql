-- =====================================================================
-- Familia · 0015 · Tipos de tareas y avisos en todos los apartados
-- - chore_types / event_types: tipos de tarea y de evento con nombre, emoji y
--   color que cada hogar configura (se crean unos cuantos por defecto).
-- - events.weekdays: repetir en varios días de la semana (jornada de L a V).
-- - Avisos al móvil para el resto de la familia:
--   tarea hecha, tarea nueva para ti, recompensa canjeada, plan de comidas,
--   evento cambiado y, cada tarde (19:00), las tareas que quedan del día.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tipos de tarea
-- ---------------------------------------------------------------------
create table public.chore_types (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name         text not null check (length(trim(name)) between 1 and 40),
  emoji        text not null default '🏷️',
  color        text not null default '#4caf50',
  position     int  not null default 0,
  archived     boolean not null default false,
  created_at   timestamptz not null default now()
);
create index chore_types_household_idx on public.chore_types(household_id);

alter table public.chores add column type_id uuid references public.chore_types(id) on delete set null;

create or replace function private.add_default_chore_types(p_hid uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.chore_types (household_id, name, emoji, color, position)
  values (p_hid, 'Limpieza', '🧹', '#3B82C4', 0),
         (p_hid, 'Cocina',   '🍳', '#E8664A', 1),
         (p_hid, 'Orden',    '🧸', '#9B59B6', 2),
         (p_hid, 'Ropa',     '🧺', '#16A085', 3),
         (p_hid, 'Mascotas', '🐶', '#D4A017', 4),
         (p_hid, 'Estudios', '📚', '#C0397B', 5)
$$;

create or replace function private.household_default_chore_types()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.add_default_chore_types(new.id);
  return null;
end $$;
create trigger households_chore_types after insert on public.households
  for each row execute function private.household_default_chore_types();

select private.add_default_chore_types(id) from public.households;

alter table public.chore_types enable row level security;
create policy chore_types_all on public.chore_types for all to authenticated
  using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
grant select, insert, update, delete on public.chore_types to authenticated;
grant all on public.chore_types to service_role;
alter publication supabase_realtime add table public.chore_types;

-- ---------------------------------------------------------------------
-- Tipos de evento (colores del calendario) y repetición por días
-- ---------------------------------------------------------------------
create table public.event_types (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name         text not null check (length(trim(name)) between 1 and 40),
  emoji        text not null default '📌',
  color        text not null default '#4caf50',
  position     int  not null default 0,
  archived     boolean not null default false,
  created_at   timestamptz not null default now()
);
create index event_types_household_idx on public.event_types(household_id);

alter table public.events
  add column type_id  uuid references public.event_types(id) on delete set null,
  -- Para 'weekly': días ISO (1 = lunes … 7 = domingo); vacío = el día de la fecha de inicio
  add column weekdays smallint[] not null default '{}';

create or replace function private.add_default_event_types(p_hid uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.event_types (household_id, name, emoji, color, position)
  values (p_hid, 'Trabajo',        '💼', '#475569', 0),
         (p_hid, 'Colegio',        '🏫', '#3B82C4', 1),
         (p_hid, 'Médico',         '🩺', '#E8664A', 2),
         (p_hid, 'Extraescolares', '⚽', '#16A085', 3),
         (p_hid, 'Familia',        '🏡', '#9B59B6', 4),
         (p_hid, 'Cumpleaños',     '🎂', '#D4A017', 5),
         (p_hid, 'Ocio',           '🎉', '#C0397B', 6)
$$;

create or replace function private.household_default_event_types()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.add_default_event_types(new.id);
  return null;
end $$;
create trigger households_event_types after insert on public.households
  for each row execute function private.household_default_event_types();

select private.add_default_event_types(id) from public.households;

alter table public.event_types enable row level security;
create policy event_types_all on public.event_types for all to authenticated
  using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
grant select, insert, update, delete on public.event_types to authenticated;
grant all on public.event_types to service_role;
alter publication supabase_realtime add table public.event_types;

create or replace function public.event_dates(e public.events, p_from date, p_to date)
returns setof date language sql stable set search_path = '' as $$
  select d::date
    from generate_series(greatest(e.start_date, p_from), least(p_to, coalesce(e.repeat_until, p_to)), interval '1 day') d
   where case e.repeat_kind
           when 'none'    then d::date = e.start_date
           when 'daily'   then true
           when 'weekly'  then case when cardinality(e.weekdays) > 0
                                    then extract(isodow from d)::smallint = any(e.weekdays)
                                    else extract(isodow from d) = extract(isodow from e.start_date) end
           when 'monthly' then extract(day from d) = extract(day from e.start_date)
           when 'yearly'  then extract(day from d) = extract(day from e.start_date)
                               and extract(month from d) = extract(month from e.start_date)
         end
$$;

-- ---------------------------------------------------------------------
-- Utilidades para los avisos
-- ---------------------------------------------------------------------
-- Cuentas del hogar, menos quien hace el cambio
create or replace function private.household_accounts(p_hid uuid, p_except uuid default null)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(user_id), '{}') from public.household_members
   where household_id = p_hid and user_id is distinct from p_except
$$;

create or replace function private.actor_name()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select nullif(trim(display_name), '') from public.profiles where id = auth.uid()), 'Alguien')
$$;

create or replace function private.day_label(d date)
returns text language sql stable set search_path = '' as $$
  select case
    when d = (now() at time zone 'Europe/Madrid')::date then 'hoy'
    when d = (now() at time zone 'Europe/Madrid')::date + 1 then 'mañana'
    else 'el ' || (array['lunes','martes','miércoles','jueves','viernes','sábado','domingo'])[extract(isodow from d)::int]
         || ' ' || extract(day from d)
  end
$$;

-- ¿Le toca a la tarea ese día? (lo mismo que hace la app)
create or replace function public.chore_due_on(c public.chores, d date)
returns boolean language sql stable set search_path = '' as $$
  select d >= c.start_date and not c.archived and case c.repeat_kind
    when 'daily'   then true
    when 'weekly'  then extract(isodow from d)::smallint = any(c.weekdays)
    when 'every_n' then (d - c.start_date) % c.every_n_days = 0
    when 'once'    then not exists (select 1 from public.chore_completions x
                                     where x.chore_id = c.id and x.done_on < d)
  end
$$;
grant execute on function public.chore_due_on(public.chores, date) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Tareas
-- ---------------------------------------------------------------------
-- Alguien marca una tarea como hecha: lo saben los demás
create or replace function private.notify_chore_done()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_chore public.chores; v_who text;
begin
  if auth.uid() is null then return null; end if;
  select * into v_chore from public.chores where id = new.chore_id;
  select name into v_who from public.family_members where id = new.member_id;
  perform private.send_push(private.household_accounts(new.household_id, auth.uid()),
    '✅ ' || v_chore.emoji || ' ' || v_chore.title,
    coalesce(v_who, 'Alguien') || ' la ha hecho' || case when new.done_on <> (now() at time zone 'Europe/Madrid')::date
                                                       then ' (' || private.day_label(new.done_on) || ')' else '' end
      || ' · +' || new.points || ' ⭐',
    'tareas', 'tarea-' || new.chore_id || '-' || new.done_on);
  return null;
end $$;
create trigger chore_completions_notify after insert on public.chore_completions
  for each row execute function private.notify_chore_done();

-- Tarea nueva (o reasignada) para alguien con cuenta: le llega a esa persona
create or replace function private.notify_chore_assigned()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if auth.uid() is null or new.assignee_id is null or new.archived then return null; end if;
  if tg_op = 'UPDATE' and old.assignee_id is not distinct from new.assignee_id then return null; end if;
  select user_id into v_user from public.family_members where id = new.assignee_id;
  if v_user is null or v_user = auth.uid() then return null; end if;
  perform private.send_push(array[v_user],
    '🧹 Tarea nueva para ti',
    new.emoji || ' ' || new.title || ' · te la ha puesto ' || private.actor_name(),
    'tareas', 'tarea-nueva-' || new.id);
  return null;
end $$;
create trigger chores_notify_assigned after insert or update of assignee_id on public.chores
  for each row execute function private.notify_chore_assigned();

-- Recompensa canjeada
create or replace function private.notify_reward_redeemed()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_who text;
begin
  if auth.uid() is null then return null; end if;
  select name into v_who from public.family_members where id = new.member_id;
  perform private.send_push(private.household_accounts(new.household_id, auth.uid()),
    '🎁 ' || new.title,
    coalesce(v_who, 'Alguien') || ' ha canjeado ' || new.cost || ' ⭐',
    'tareas', 'canje-' || new.id);
  return null;
end $$;
create trigger reward_redemptions_notify after insert on public.reward_redemptions
  for each row execute function private.notify_reward_redeemed();

-- Cada tarde, lo que queda por hacer hoy (a todas las cuentas del hogar)
create table private.chore_digest_sent (
  household_id uuid not null references public.households(id) on delete cascade,
  day          date not null,
  primary key (household_id, day)
);

create or replace function private.send_chore_digest(p_force boolean default false)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Europe/Madrid')::date;
  r record; v_n int := 0;
begin
  if not p_force and extract(hour from now() at time zone 'Europe/Madrid') <> 19 then return 0; end if;
  for r in
    select c.household_id,
           count(*) as pending,
           string_agg(c.emoji || ' ' || c.title || coalesce(' (' || f.name || ')', ''), ', ' order by c.created_at) as names
      from public.chores c
      left join public.family_members f on f.id = c.assignee_id
     where public.chore_due_on(c, v_today)
       and not exists (select 1 from public.chore_completions x where x.chore_id = c.id and x.done_on = v_today)
       and not exists (select 1 from private.chore_digest_sent s where s.household_id = c.household_id and s.day = v_today)
     group by c.household_id
  loop
    insert into private.chore_digest_sent (household_id, day) values (r.household_id, v_today);
    perform private.send_push(private.household_accounts(r.household_id),
      case when r.pending = 1 then '🧹 Queda 1 tarea por hacer hoy' else '🧹 Quedan ' || r.pending || ' tareas por hacer hoy' end,
      left(r.names, 180), 'tareas', 'tareas-' || v_today);
    v_n := v_n + 1;
  end loop;
  delete from private.chore_digest_sent where day < v_today - 30;
  return v_n;
end $$;
revoke execute on function private.send_chore_digest(boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Plan de comidas
-- ---------------------------------------------------------------------
create or replace function private.notify_meal_added()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or new.day < (now() at time zone 'Europe/Madrid')::date then return null; end if;
  perform private.send_push(private.household_accounts(new.household_id, auth.uid()),
    '🍽️ Plan de comidas',
    private.actor_name() || ' ha puesto ' || new.title || ' para la ' || new.slot || ' de ' || private.day_label(new.day),
    'comidas', 'plan-' || new.day || '-' || new.slot);
  return null;
end $$;
create trigger meal_plan_notify after insert on public.meal_plan
  for each row execute function private.notify_meal_added();

-- ---------------------------------------------------------------------
-- Calendario: también si cambia la fecha, la hora o el título
-- ---------------------------------------------------------------------
create or replace function private.notify_event_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return null; end if;
  if (old.start_date, old.start_time, old.title) is not distinct from (new.start_date, new.start_time, new.title) then
    return null;
  end if;
  perform private.send_push(private.event_recipients(new, auth.uid()),
    '📅 ' || new.title,
    private.actor_name() || ' lo ha cambiado: ' || private.event_when(new),
    'calendario', 'evento-' || new.id);
  return null;
end $$;
create trigger events_notify_update after update on public.events
  for each row execute function private.notify_event_update();

-- Resumen de tareas: se comprueba cada hora y solo sale a las 19:00 (hora de España)
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('familia-tareas-pendientes', '0 * * * *', 'select private.send_chore_digest()');
  end if;
end $$;
