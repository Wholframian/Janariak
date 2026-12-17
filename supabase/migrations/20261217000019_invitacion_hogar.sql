-- Al aceptar una invitación, la persona pasa a usar ese hogar.
-- Antes solo se añadía como miembro y su cuenta seguía mostrando su propio hogar
-- («Mi casa», creado al registrarse), así que no veía nada de la familia que la invitó.

create or replace function public.accept_invite(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_hid uuid;
begin
  if auth.uid() is null then raise exception 'Necesitas iniciar sesión'; end if;
  update public.household_invites
     set used_by = auth.uid(), used_at = now()
   where code = p_code and used_by is null and expires_at > now()
  returning household_id into v_hid;
  if v_hid is null then raise exception 'Invitación no válida o caducada'; end if;
  insert into public.household_members (household_id, user_id)
  values (v_hid, auth.uid()) on conflict do nothing;
  update public.profiles set default_household_id = v_hid where id = auth.uid();
  return v_hid;
end $$;

revoke execute on function public.accept_invite(text) from public, anon;
grant  execute on function public.accept_invite(text) to authenticated;

-- Arreglo para quien ya aceptó una invitación: su hogar pasa a ser el de la última que aceptó
-- (si sigue siendo miembro).
update public.profiles p
   set default_household_id = last.household_id
  from (
    select distinct on (i.used_by) i.used_by, i.household_id
      from public.household_invites i
      join public.household_members m on m.household_id = i.household_id and m.user_id = i.used_by
     where i.used_by is not null
     order by i.used_by, i.used_at desc
  ) last
 where p.id = last.used_by
   and p.default_household_id is distinct from last.household_id;
