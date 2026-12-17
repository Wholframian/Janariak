-- Revisión general (diciembre 2026): hogares y nombres.
--
-- 1. Al aceptar una invitación, el hogar «Mi casa» que se creó solo al registrarse
--    (y que nadie ha usado) se borra. Así quien entra no ve «Estás en varios hogares»
--    con un hogar vacío que no sabe de dónde sale.
-- 2. Abrir una invitación de un hogar del que ya eres miembro no la gasta.
-- 3. Salir de un hogar (leave_household) desde «Mi hogar».
-- 4. El nombre que cada uno se pone en «Familia» es también el de su cuenta
--    (el que sale en los avisos, en las listas y en «Cuentas con acceso»).

-- 5. Borrar un hogar (o la cuenta de su última persona) fallaba si en sus listas o
--    en su despensa había productos propios del hogar (texto libre que se convirtió en
--    producto): esas claves se comprobaban antes de que se borraran también las filas
--    de las listas y la despensa. Ahora se comprueban al terminar.
alter table public.list_items drop constraint list_items_ingredient_id_fkey,
  add constraint list_items_ingredient_id_fkey foreign key (ingredient_id) references public.ingredients (id) deferrable initially deferred;
alter table public.pantry_items drop constraint pantry_items_ingredient_id_fkey,
  add constraint pantry_items_ingredient_id_fkey foreign key (ingredient_id) references public.ingredients (id) deferrable initially deferred;
alter table public.recipe_ingredients drop constraint recipe_ingredients_ingredient_id_fkey,
  add constraint recipe_ingredients_ingredient_id_fkey foreign key (ingredient_id) references public.ingredients (id) deferrable initially deferred;

-- ¿Es un hogar que solo tiene a esta persona y en el que no hay nada suyo?
create or replace function private.is_untouched_household(p_hid uuid, p_uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.households h where h.id = p_hid and h.created_by = p_uid)
     and not exists (select 1 from public.household_members m where m.household_id = p_hid and m.user_id <> p_uid)
     and not exists (select 1 from public.lists l where l.household_id = p_hid and not l.is_default)
     and not exists (select 1 from public.list_items i join public.lists l on l.id = i.list_id where l.household_id = p_hid)
     and not exists (select 1 from public.pantry_items x where x.household_id = p_hid)
     and not exists (select 1 from public.recipes x where x.household_id = p_hid)
     and not exists (select 1 from public.ingredients x where x.household_id = p_hid)
     and not exists (select 1 from public.events x where x.household_id = p_hid)
     and not exists (select 1 from public.meal_plan x where x.household_id = p_hid)
     and not exists (select 1 from public.chores x where x.household_id = p_hid)
     and not exists (select 1 from public.family_members f where f.household_id = p_hid and f.user_id is null)
$$;

create or replace function public.accept_invite(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_hid uuid; v_prev uuid; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Necesitas iniciar sesión'; end if;

  -- Si ya es de ese hogar, solo pasa a verlo (la invitación queda para otra persona)
  select i.household_id into v_hid
    from public.household_invites i
    join public.household_members m on m.household_id = i.household_id and m.user_id = v_uid
   where i.code = p_code;
  if v_hid is not null then
    update public.profiles set default_household_id = v_hid where id = v_uid;
    return v_hid;
  end if;

  update public.household_invites
     set used_by = v_uid, used_at = now()
   where code = p_code and used_by is null and expires_at > now()
  returning household_id into v_hid;
  if v_hid is null then raise exception 'Invitación no válida o caducada'; end if;

  select default_household_id into v_prev from public.profiles where id = v_uid;
  insert into public.household_members (household_id, user_id)
  values (v_hid, v_uid) on conflict do nothing;
  update public.profiles set default_household_id = v_hid where id = v_uid;

  if v_prev is not null and v_prev <> v_hid and private.is_untouched_household(v_prev, v_uid) then
    delete from public.households where id = v_prev;
  end if;
  return v_hid;
end $$;

revoke execute on function public.accept_invite(text) from public, anon;
grant  execute on function public.accept_invite(text) to authenticated;

-- Salir de un hogar. No se puede salir del único que tienes.
create or replace function public.leave_household(p_household_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_next uuid;
begin
  if v_uid is null then raise exception 'Necesitas iniciar sesión'; end if;
  if not exists (select 1 from public.household_members where household_id = p_household_id and user_id = v_uid) then
    raise exception 'No eres de ese hogar';
  end if;
  select household_id into v_next from public.household_members
   where user_id = v_uid and household_id <> p_household_id
   order by joined_at limit 1;
  if v_next is null then raise exception 'Es tu único hogar: no puedes salir de él'; end if;

  -- Si se va quien lo creó y queda alguien, el más antiguo pasa a ser propietario
  if exists (select 1 from public.household_members where household_id = p_household_id and user_id = v_uid and role = 'owner')
     and not exists (select 1 from public.household_members where household_id = p_household_id and user_id <> v_uid and role = 'owner') then
    update public.household_members set role = 'owner'
     where household_id = p_household_id
       and user_id = (select user_id from public.household_members
                       where household_id = p_household_id and user_id <> v_uid
                       order by joined_at limit 1);
  end if;

  delete from public.household_members where household_id = p_household_id and user_id = v_uid;
  update public.profiles set default_household_id = v_next
   where id = v_uid and (default_household_id is null or default_household_id = p_household_id);

  -- Un hogar sin nadie no lo puede ver ni usar nadie: fuera (si algo lo impide, se queda sin miembros)
  if not exists (select 1 from public.household_members where household_id = p_household_id) then
    begin
      delete from public.households where id = p_household_id;
    exception when foreign_key_violation then null;
    end;
  end if;
  return v_next;
end $$;

revoke execute on function public.leave_household(uuid) from public, anon;
grant  execute on function public.leave_household(uuid) to authenticated;

-- El nombre de la ficha de «Familia» de una persona con cuenta es el nombre de su cuenta
create or replace function private.sync_profile_name()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null and new.name is distinct from old.name and trim(new.name) <> '' then
    update public.profiles set display_name = trim(new.name)
     where id = new.user_id and display_name is distinct from trim(new.name);
  end if;
  return new;
end $$;

drop trigger if exists family_members_profile_name on public.family_members;
create trigger family_members_profile_name
  after update of name on public.family_members
  for each row execute function private.sync_profile_name();

-- Quien ya se cambió el nombre en «Familia» (la ficha empezó con el nombre de la cuenta)
update public.profiles p
   set display_name = trim(f.name)
  from public.family_members f
 where f.user_id = p.id
   and f.household_id = p.default_household_id
   and not f.archived
   and trim(f.name) not in ('', 'Sin nombre')
   and trim(f.name) <> p.display_name;

-- Limpieza: quien ya aceptó una invitación y conserva un «Mi casa» vacío que no usa
delete from public.households h
 using public.profiles p
 where h.created_by = p.id
   and p.default_household_id is not null
   and p.default_household_id <> h.id
   and private.is_untouched_household(h.id, p.id);
