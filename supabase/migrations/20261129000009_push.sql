-- =====================================================================
-- Janariak · 0009 · Avisos al móvil (Web Push)
-- - push_subscriptions: un registro por dispositivo con los avisos activados.
-- - Al añadir o marcar como comprado algo en una lista, un trigger avisa a la
--   función `notify` (Edge Function), que envía el aviso al resto del hogar.
-- - La URL de la función y el secreto compartido viven en private.app_config,
--   fuera de la API. Sin URL configurada (local, CI) no se envía nada.
-- =====================================================================
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  end if;
end $$;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.app_config (
  key   text primary key,
  value text not null
);
insert into private.app_config (key, value)
values ('notify_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Suscripciones
-- ---------------------------------------------------------------------
create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
create policy push_select on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy push_delete on public.push_subscriptions for delete to authenticated using (user_id = (select auth.uid()));
grant select, delete on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;

-- Guarda (o mueve a este usuario) la suscripción de este dispositivo
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Necesitas iniciar sesión'; end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, p_user_agent)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, created_at = now();
end $$;
revoke execute on function public.save_push_subscription(text, text, text, text) from public, anon;
grant  execute on function public.save_push_subscription(text, text, text, text) to authenticated;

-- Solo la función `notify` (service_role) puede leer el secreto compartido
create or replace function public.push_secret()
returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  -- Doble cerrojo: además de los permisos, exige el rol service_role de la petición
  if coalesce(current_setting('role', true), '') <> 'service_role'
     and coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') <> 'service_role' then
    raise insufficient_privilege using message = 'Solo para el servidor de avisos';
  end if;
  return (select value from private.app_config where key = 'notify_secret');
end $$;
revoke execute on function public.push_secret() from public, anon, authenticated;
grant  execute on function public.push_secret() to service_role;

-- ---------------------------------------------------------------------
-- Trigger: una llamada por lista y por sentencia (añadir una receta = un aviso)
-- ---------------------------------------------------------------------
create or replace function private.send_list_notification(p_list_id uuid, p_action text, p_names text[])
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url    text;
  v_secret text;
begin
  select value into v_url from private.app_config where key = 'notify_url';
  if v_url is null or auth.uid() is null or to_regproc('net.http_post') is null then
    return;
  end if;
  select value into v_secret from private.app_config where key = 'notify_secret';
  perform net.http_post(
    url     := v_url,
    body    := jsonb_build_object('list_id', p_list_id, 'actor', auth.uid(), 'action', p_action, 'names', to_jsonb(p_names)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-janariak-secret', v_secret)
  );
end $$;
revoke execute on function private.send_list_notification(uuid, text, text[]) from public, anon, authenticated;

create or replace function private.notify_list_insert()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in
    select n.list_id, array_agg(coalesce(i.name, n.custom_name, '') order by n.created_at) as names
      from new_rows n left join public.ingredients i on i.id = n.ingredient_id
     where not n.is_checked
     group by n.list_id
  loop
    perform private.send_list_notification(r.list_id, 'added', r.names);
  end loop;
  return null;
end $$;

-- Comprado (false -> true) o vuelto a pedir (true -> false)
create or replace function private.notify_list_update()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in
    select n.list_id, case when n.is_checked then 'checked' else 'added' end as action,
           array_agg(coalesce(i.name, n.custom_name, '') order by n.created_at) as names
      from new_rows n
      join old_rows o on o.id = n.id
      left join public.ingredients i on i.id = n.ingredient_id
     where n.is_checked is distinct from o.is_checked
     group by 1, 2
  loop
    perform private.send_list_notification(r.list_id, r.action, r.names);
  end loop;
  return null;
end $$;

-- Postgres no permite transition tables en triggers de varias operaciones: uno por operación
create trigger list_items_notify_insert
  after insert on public.list_items
  referencing new table as new_rows
  for each statement execute function private.notify_list_insert();

create trigger list_items_notify_update
  after update on public.list_items
  referencing old table as old_rows new table as new_rows
  for each statement execute function private.notify_list_update();
