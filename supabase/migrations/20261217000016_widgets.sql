-- =====================================================================
-- Familia · 0016 · Datos para los widgets del móvil
-- Un widget no tiene sesión: usa un token propio (uno por dispositivo),
-- que se crea desde la app con sesión iniciada y se puede revocar.
-- Las funciones widget_* las llama el widget con la clave pública + token;
-- actúan como la persona dueña del token (los avisos salen igual).
-- =====================================================================

create table private.widget_tokens (
  token      text primary key default encode(extensions.gen_random_bytes(24), 'hex'),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  device     text,
  created_at timestamptz not null default now(),
  last_used  timestamptz
);

-- Crear un token para este dispositivo (desde la app, con sesión)
create or replace function public.create_widget_token(p_device text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare v_token text;
begin
  if auth.uid() is null then raise exception 'Necesitas iniciar sesión'; end if;
  insert into private.widget_tokens (user_id, device) values (auth.uid(), left(p_device, 80))
  returning token into v_token;
  return v_token;
end $$;
revoke execute on function public.create_widget_token(text) from public, anon;
grant  execute on function public.create_widget_token(text) to authenticated;

-- Quitar los widgets de todos mis dispositivos
create or replace function public.revoke_widget_tokens()
returns int language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  delete from private.widget_tokens where user_id = auth.uid();
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke execute on function public.revoke_widget_tokens() from public, anon;
grant  execute on function public.revoke_widget_tokens() to authenticated;

-- Valida el token y actúa como su dueño durante esta petición
create or replace function private.widget_login(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  update private.widget_tokens set last_used = now()
   where token = p_token returning user_id into v_user;
  if v_user is null then raise exception 'Widget no válido: ábrelo de nuevo desde la app' using errcode = '28000'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user::text, true);
  return v_user;
end $$;

create or replace function private.widget_household(p_user uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select coalesce(p.default_household_id,
                  (select household_id from public.household_members where user_id = p_user order by joined_at limit 1))
    from public.profiles p where p.id = p_user
$$;

-- Todo lo que muestran los widgets, de una vez
create or replace function public.widget_data(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.widget_login(p_token);
  v_hid uuid := private.widget_household(v_user);
  v_today date := (now() at time zone 'Europe/Madrid')::date;
  v_list uuid;
begin
  select id into v_list from public.lists
   where household_id = v_hid and archived_at is null order by is_default desc, created_at limit 1;
  return jsonb_build_object(
    'today', v_today,
    'household', (select name from public.households where id = v_hid),
    'chores', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'title', c.title, 'emoji', c.emoji, 'points', c.points,
               'assignee', f.name, 'color', coalesce(t.color, f.color, '#4caf50'),
               'done', exists (select 1 from public.chore_completions x where x.chore_id = c.id and x.done_on = v_today))
             order by (exists (select 1 from public.chore_completions x where x.chore_id = c.id and x.done_on = v_today)), c.created_at)
        from public.chores c
        left join public.family_members f on f.id = c.assignee_id
        left join public.chore_types t on t.id = c.type_id
       where c.household_id = v_hid and public.chore_due_on(c, v_today)), '[]'),
    'list', jsonb_build_object(
      'id', v_list,
      'name', (select name from public.lists where id = v_list),
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'id', i.id, 'name', coalesce(g.name, i.custom_name),
                 'icon', g.icon, 'qty', trim(coalesce(i.quantity::text, '') || ' ' || coalesce(i.unit_code, '')))
               order by i.created_at desc)
          from public.list_items i left join public.ingredients g on g.id = i.ingredient_id
         where i.list_id = v_list and not i.is_checked), '[]')),
    'events', coalesce((
      select jsonb_agg(x order by x->>'day', x->>'time')
        from (select jsonb_build_object(
                       'id', e.id, 'title', e.title, 'emoji', e.emoji, 'day', d,
                       'time', to_char(e.start_time, 'HH24:MI'),
                       'color', coalesce(t.color, '#2e7d32')) as x
                from public.events e
                left join public.event_types t on t.id = e.type_id
               cross join lateral public.event_dates(e, v_today, v_today + 6) d
               where e.household_id = v_hid
               order by d, e.start_time nulls first
               limit 20) s), '[]'),
    'meals', coalesce((
      select jsonb_agg(jsonb_build_object('slot', m.slot, 'title', m.title) order by m.slot)
        from public.meal_plan m where m.household_id = v_hid and m.day = v_today), '[]')
  );
end $$;

-- Marcar o desmarcar una tarea de hoy desde el widget.
-- Si la tarea es de alguien, cuenta para esa persona; si no, para el dueño del widget.
create or replace function public.widget_toggle_chore(p_token text, p_chore uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.widget_login(p_token);
  v_today date := (now() at time zone 'Europe/Madrid')::date;
  v_chore public.chores; v_member uuid;
begin
  select * into v_chore from public.chores where id = p_chore;
  if v_chore.id is null or not exists (select 1 from public.household_members
                                        where household_id = v_chore.household_id and user_id = v_user) then
    raise exception 'Tarea no encontrada';
  end if;
  if exists (select 1 from public.chore_completions where chore_id = p_chore and done_on = v_today) then
    delete from public.chore_completions where chore_id = p_chore and done_on = v_today;
    return false;
  end if;
  v_member := coalesce(v_chore.assignee_id,
    (select id from public.family_members where household_id = v_chore.household_id and user_id = v_user));
  insert into public.chore_completions (chore_id, member_id, done_on) values (p_chore, v_member, v_today);
  return true;
end $$;

-- Marcar como comprado desde el widget (pasa a la despensa como en la app)
create or replace function public.widget_check_item(p_token text, p_item uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.widget_login(p_token);
begin
  update public.list_items i set is_checked = true
   where i.id = p_item
     and exists (select 1 from public.lists l join public.household_members m on m.household_id = l.household_id
                  where l.id = i.list_id and m.user_id = v_user);
  if not found then raise exception 'Artículo no encontrado'; end if;
end $$;

-- Añadir algo a la lista desde el widget (texto libre, como al escribir en la app)
create or replace function public.widget_add_item(p_token text, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.widget_login(p_token);
  v_list uuid;
  v_ing uuid;
begin
  if length(trim(coalesce(p_name, ''))) = 0 then return; end if;
  select l.id into v_list from public.lists l
   where l.household_id = private.widget_household(v_user) and l.archived_at is null
   order by l.is_default desc, l.created_at limit 1;
  select id into v_ing from public.ingredients
   where household_id is null and lower(name) = lower(trim(p_name)) limit 1;
  perform public.add_list_item(v_list, v_ing, case when v_ing is null then trim(p_name) end);
end $$;

revoke execute on function public.widget_data(text), public.widget_toggle_chore(text, uuid),
                           public.widget_check_item(text, uuid), public.widget_add_item(text, text) from public;
grant execute on function public.widget_data(text), public.widget_toggle_chore(text, uuid),
                          public.widget_check_item(text, uuid), public.widget_add_item(text, text) to anon, authenticated, service_role;
revoke execute on function private.widget_login(text), private.widget_household(uuid) from public, anon, authenticated;
