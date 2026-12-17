-- =====================================================================
-- Familia · 0017 · Widget de calendario
-- - widget_calendar: los eventos (con sus repeticiones) de un rango de
--   fechas, con el color de su tipo, para pintar el mes en el widget.
-- - widget_add_event: crear un evento desde el widget (avisa al resto
--   de la familia igual que desde la app).
-- =====================================================================

create or replace function public.widget_calendar(p_token text, p_from date, p_to date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.widget_login(p_token);
  v_hid uuid := private.widget_household(v_user);
begin
  if p_to < p_from or p_to - p_from > 62 then raise exception 'Rango de fechas no válido'; end if;
  return jsonb_build_object(
    'today', (now() at time zone 'Europe/Madrid')::date,
    'from', p_from,
    'to', p_to,
    'events', coalesce((
      select jsonb_agg(x.j order by x.d, x.t nulls first, x.title)
        from (
          select d, e.start_time as t, e.title,
                 jsonb_build_object(
                   'id', e.id, 'day', d, 'title', e.title, 'emoji', e.emoji,
                   'time', to_char(e.start_time, 'HH24:MI'), 'end', to_char(e.end_time, 'HH24:MI'),
                   'location', e.location,
                   'type', t.name, 'color', coalesce(t.color, f.color, '#C2412A'),
                   'who', (select string_agg(fm.name, ', ' order by fm.position)
                             from public.family_members fm where fm.id = any(e.member_ids))) as j
            from public.events e
            left join public.event_types t on t.id = e.type_id
            left join public.family_members f on cardinality(e.member_ids) = 1 and f.id = e.member_ids[1]
           cross join lateral (
             -- Eventos de varios días (sin repetir): se ven en todos sus días
             select g::date as d
               from generate_series(greatest(e.start_date, p_from), least(e.end_date, p_to), interval '1 day') g
              where e.repeat_kind = 'none' and e.end_date is not null and e.end_date > e.start_date
             union
             select d from public.event_dates(e, p_from, p_to) d
              where not (e.repeat_kind = 'none' and e.end_date is not null and e.end_date > e.start_date)
           ) days
           where e.household_id = v_hid
        ) x), '[]')
  );
end $$;

create or replace function public.widget_add_event(p_token text, p_title text, p_date date, p_time text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.widget_login(p_token);
  v_id uuid;
begin
  if length(trim(coalesce(p_title, ''))) = 0 then raise exception 'Ponle un título al evento'; end if;
  insert into public.events (household_id, title, start_date, start_time, remind_minutes, created_by)
  values (private.widget_household(v_user), left(trim(p_title), 120), p_date,
          nullif(trim(coalesce(p_time, '')), '')::time,
          case when nullif(trim(coalesce(p_time, '')), '') is null then null else 60 end,
          v_user)
  returning id into v_id;
  return v_id;
end $$;

revoke execute on function public.widget_calendar(text, date, date), public.widget_add_event(text, text, date, text) from public;
grant execute on function public.widget_calendar(text, date, date), public.widget_add_event(text, text, date, text)
  to anon, authenticated, service_role;
