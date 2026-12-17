-- =====================================================================
-- Janariak · 0014 · Plan semanal de comidas y calendario familiar
-- - meal_plan: qué se come cada día (receta del recetario o texto libre).
-- - add_meal_plan_to_list: lo que falta de las recetas de unos días, a la lista.
-- - events: calendario compartido con repetición y aviso previo.
-- - Avisos: send_push (genérico) + recordatorios de eventos cada minuto (pg_cron).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Plan de comidas
-- ---------------------------------------------------------------------
create table public.meal_plan (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  day          date not null,
  slot         text not null default 'cena' check (slot in ('desayuno', 'comida', 'merienda', 'cena')),
  recipe_id    uuid references public.recipes(id) on delete set null,
  title        text not null check (length(trim(title)) between 1 and 120),
  servings     smallint check (servings between 1 and 50),
  note         text,
  added_to_list boolean not null default false,
  created_by   uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index meal_plan_household_day_idx on public.meal_plan(household_id, day);

-- Añade a la lista lo que falta de las recetas planificadas entre dos fechas.
-- Devuelve cuántas recetas se han mandado. Respeta RLS (security invoker).
create or replace function public.add_meal_plan_to_list(p_list_id uuid, p_from date, p_to date)
returns int language plpgsql security invoker set search_path = '' as $$
declare v_hid uuid; r record; v_n int := 0;
begin
  select household_id into v_hid from public.lists where id = p_list_id;
  if v_hid is null then raise exception 'Lista no encontrada'; end if;
  for r in
    select id, recipe_id, servings from public.meal_plan
     where household_id = v_hid and day between p_from and p_to and recipe_id is not null
     order by day, slot
  loop
    perform public.add_recipe_to_list(r.recipe_id, p_list_id, r.servings);
    update public.meal_plan set added_to_list = true where id = r.id;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- ---------------------------------------------------------------------
-- Calendario
-- ---------------------------------------------------------------------
create table public.events (
  id             uuid primary key default gen_random_uuid(),
  household_id   uuid not null references public.households(id) on delete cascade,
  title          text not null check (length(trim(title)) between 1 and 120),
  notes          text,
  location       text,
  emoji          text,
  -- Hora local de la familia: fecha + hora (sin hora = todo el día)
  start_date     date not null,
  start_time     time,
  end_date       date,
  end_time       time,
  tz             text not null default 'Europe/Madrid',
  repeat_kind    text not null default 'none' check (repeat_kind in ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  repeat_until   date,
  -- Personas de la familia (family_members.id); vacío = toda la familia
  member_ids     uuid[] not null default '{}',
  remind_minutes int check (remind_minutes between 0 and 20160),
  created_by     uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at     timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
create index events_household_idx on public.events(household_id, start_date);

-- Fechas en las que se repite un evento (de p_from a p_to, ambas incluidas)
create or replace function public.event_dates(e public.events, p_from date, p_to date)
returns setof date language sql stable set search_path = '' as $$
  select d::date
    from generate_series(greatest(e.start_date, p_from), least(p_to, coalesce(e.repeat_until, p_to)), interval '1 day') d
   where case e.repeat_kind
           when 'none'    then d::date = e.start_date
           when 'daily'   then true
           when 'weekly'  then extract(isodow from d) = extract(isodow from e.start_date)
           when 'monthly' then extract(day from d) = extract(day from e.start_date)
           when 'yearly'  then extract(day from d) = extract(day from e.start_date)
                               and extract(month from d) = extract(month from e.start_date)
         end
$$;

-- ---------------------------------------------------------------------
-- Seguridad
-- ---------------------------------------------------------------------
alter table public.meal_plan enable row level security;
alter table public.events    enable row level security;

create policy meal_plan_all on public.meal_plan for all to authenticated
  using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy events_all on public.events for all to authenticated
  using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));

grant select, insert, update, delete on public.meal_plan, public.events to authenticated;
grant all on public.meal_plan, public.events to service_role;
revoke execute on function public.add_meal_plan_to_list(uuid, date, date) from public, anon;
grant  execute on function public.add_meal_plan_to_list(uuid, date, date) to authenticated, service_role;
revoke execute on function public.event_dates(public.events, date, date) from public, anon;
grant  execute on function public.event_dates(public.events, date, date) to authenticated, service_role;

alter publication supabase_realtime add table public.meal_plan, public.events;

-- ---------------------------------------------------------------------
-- Avisos genéricos: la función `notify` los manda a estas personas
-- ---------------------------------------------------------------------
create or replace function private.send_push(p_user_ids uuid[], p_title text, p_body text, p_url text, p_tag text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  select value into v_url from private.app_config where key = 'notify_url';
  if v_url is null or to_regproc('net.http_post') is null or coalesce(cardinality(p_user_ids), 0) = 0 then
    return;
  end if;
  select value into v_secret from private.app_config where key = 'notify_secret';
  perform net.http_post(
    url     := v_url,
    body    := jsonb_build_object('kind', 'generic', 'user_ids', to_jsonb(p_user_ids),
                                  'title', p_title, 'body', p_body, 'url', p_url, 'tag', p_tag),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-janariak-secret', v_secret)
  );
end $$;
revoke execute on function private.send_push(uuid[], text, text, text, text) from public, anon, authenticated;

-- Cuentas a las que avisar de un evento: las de sus personas, o todo el hogar
create or replace function private.event_recipients(e public.events, p_except uuid default null)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct u), '{}') from (
    select f.user_id as u from public.family_members f
     where f.household_id = e.household_id and f.user_id is not null and not f.archived
       and f.id = any(e.member_ids)
    union all
    select m.user_id from public.household_members m
     where m.household_id = e.household_id
       and not exists (select 1 from public.family_members f
                        where f.id = any(e.member_ids) and f.user_id is not null)
  ) x where u is distinct from p_except
$$;

create or replace function private.event_when(e public.events)
returns text language sql stable set search_path = '' as $$
  select (array['lun','mar','mié','jue','vie','sáb','dom'])[extract(isodow from e.start_date)::int]
         || ' ' || extract(day from e.start_date)
         || coalesce(' a las ' || to_char(e.start_time, 'HH24:MI'), '')
$$;

-- Al crear un evento, aviso al resto de la familia
create or replace function private.notify_event_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_who text;
begin
  if auth.uid() is null then return null; end if;
  select coalesce(nullif(display_name, ''), 'Alguien') into v_who from public.profiles where id = auth.uid();
  perform private.send_push(private.event_recipients(new, auth.uid()),
    '📅 ' || new.title, v_who || ' lo ha añadido al calendario: ' || private.event_when(new),
    'calendario', 'evento-' || new.id);
  return null;
end $$;
create trigger events_notify_insert after insert on public.events
  for each row execute function private.notify_event_insert();

-- Recordatorios: lo que toca avisar en los últimos 10 minutos y aún no se avisó
create table private.event_reminders_sent (
  event_id   uuid not null references public.events(id) on delete cascade,
  occurs_at  timestamptz not null,
  sent_at    timestamptz not null default now(),
  primary key (event_id, occurs_at)
);

create or replace function private.send_event_reminders()
returns int language plpgsql security definer set search_path = '' as $$
declare r record; v_n int := 0;
begin
  for r in
    select e as ev, x.occurs_at
      from public.events e
     cross join lateral (
       select ((d + coalesce(e.start_time, time '09:00')) at time zone e.tz) as occurs_at
         from public.event_dates(e, (now() at time zone e.tz)::date - 1, (now() at time zone e.tz)::date + 15) d
     ) x
     where e.remind_minutes is not null
       and x.occurs_at - make_interval(mins => e.remind_minutes) between now() - interval '10 minutes' and now()
       and not exists (select 1 from private.event_reminders_sent s where s.event_id = e.id and s.occurs_at = x.occurs_at)
  loop
    insert into private.event_reminders_sent (event_id, occurs_at) values ((r.ev).id, r.occurs_at);
    perform private.send_push(private.event_recipients(r.ev),
      '⏰ ' || (r.ev).title,
      case when (r.ev).start_time is null then 'Hoy, todo el día'
           when (r.ev).remind_minutes = 0 then 'Ahora'
           else 'A las ' || to_char((r.ev).start_time, 'HH24:MI') end
        || coalesce(' · ' || (r.ev).location, ''),
      'calendario', 'recordatorio-' || (r.ev).id);
    v_n := v_n + 1;
  end loop;
  delete from private.event_reminders_sent where sent_at < now() - interval '30 days';
  return v_n;
end $$;
revoke execute on function private.send_event_reminders() from public, anon, authenticated;

-- Cada minuto (si pg_cron está disponible: en Supabase lo está)
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('janariak-recordatorios', '* * * * *', 'select private.send_event_reminders()');
  end if;
end $$;
