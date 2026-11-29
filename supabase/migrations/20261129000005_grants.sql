-- =====================================================================
-- Janariak · 0005 · Permisos de tabla para la API
-- Los proyectos nuevos de Supabase ya no dan permisos por defecto a los
-- roles de la API sobre las tablas de public; sin ellos la app recibe
-- "permission denied for table ...". La seguridad fila a fila la siguen
-- poniendo las políticas RLS de 0002: esto solo abre la puerta a ellas.
-- =====================================================================

grant usage on schema public to anon, authenticated, service_role;

-- Usuarios con sesión: leen y escriben lo que RLS les permita
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- Rol de servicio (solo servidor; salta RLS)
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Lo mismo para lo que creen migraciones futuras
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant usage, select on sequences to authenticated;
alter default privileges in schema public
  grant execute on functions to authenticated;
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant all on sequences to service_role;
alter default privileges in schema public
  grant execute on functions to service_role;

-- Sin sesión no se usa ninguna función de la app
revoke execute on function public.accept_invite(text) from anon;
