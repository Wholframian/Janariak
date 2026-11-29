-- =====================================================================
-- Janariak · 0002 · Seguridad (RLS), Storage y tiempo real
-- Regla: ves y editas lo de tus hogares y tus recetas; las públicas, todos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Funciones auxiliares (security definer para evitar recursión en RLS)
-- ---------------------------------------------------------------------
create or replace function public.is_household_member(hid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members
                 where household_id = hid and user_id = (select auth.uid()))
$$;

create or replace function public.is_household_owner(hid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members
                 where household_id = hid and user_id = (select auth.uid()) and role = 'owner')
$$;

create or replace function public.shares_household_with(uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members a
                 join public.household_members b using (household_id)
                 where a.user_id = (select auth.uid()) and b.user_id = uid)
$$;

create or replace function public.can_access_list(lid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.lists l
                 where l.id = lid and public.is_household_member(l.household_id))
$$;

create or replace function public.can_read_recipe(rid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.recipes r where r.id = rid and (
    r.visibility = 'public' or r.owner_id = (select auth.uid())
    or (r.visibility = 'household' and public.is_household_member(r.household_id))))
$$;

create or replace function public.owns_recipe(rid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.recipes where id = rid and owner_id = (select auth.uid()))
$$;

-- Unirse a un hogar con un código de invitación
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
  return v_hid;
end $$;

revoke execute on function public.accept_invite(text) from public, anon;
grant  execute on function public.accept_invite(text) to authenticated;

-- ---------------------------------------------------------------------
-- Activar RLS
-- ---------------------------------------------------------------------
alter table public.profiles           enable row level security;
alter table public.households         enable row level security;
alter table public.household_members  enable row level security;
alter table public.household_invites  enable row level security;
alter table public.categories         enable row level security;
alter table public.units              enable row level security;
alter table public.ingredients        enable row level security;
alter table public.ingredient_aliases enable row level security;
alter table public.recipes            enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.recipe_steps       enable row level security;
alter table public.step_ingredients   enable row level security;
alter table public.recipe_favorites   enable row level security;
alter table public.cooking_sessions   enable row level security;
alter table public.lists              enable row level security;
alter table public.list_items         enable row level security;
alter table public.list_item_sources  enable row level security;
alter table public.pantry_items       enable row level security;

-- ---------------------------------------------------------------------
-- Perfiles
-- ---------------------------------------------------------------------
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.shares_household_with(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- Hogares
-- ---------------------------------------------------------------------
create policy households_select on public.households for select to authenticated
  using (public.is_household_member(id) or created_by = (select auth.uid()));
create policy households_insert on public.households for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy households_update on public.households for update to authenticated
  using (public.is_household_owner(id));
create policy households_delete on public.households for delete to authenticated
  using (public.is_household_owner(id));

create policy members_select on public.household_members for select to authenticated
  using (public.is_household_member(household_id));
create policy members_update on public.household_members for update to authenticated
  using (public.is_household_owner(household_id));
create policy members_delete on public.household_members for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_household_owner(household_id));
-- Sin política de insert: se entra por el trigger de alta o por accept_invite()

create policy invites_all on public.household_invites for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- ---------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------
create policy categories_read on public.categories for select to authenticated using (true);
create policy units_read      on public.units      for select to authenticated using (true);

create policy ingredients_select on public.ingredients for select to authenticated
  using (household_id is null or public.is_household_member(household_id));
create policy ingredients_insert on public.ingredients for insert to authenticated
  with check (household_id is not null and public.is_household_member(household_id));
create policy ingredients_update on public.ingredients for update to authenticated
  using (household_id is not null and public.is_household_member(household_id))
  with check (household_id is not null and public.is_household_member(household_id));
create policy ingredients_delete on public.ingredients for delete to authenticated
  using (household_id is not null and public.is_household_member(household_id));

create policy aliases_select on public.ingredient_aliases for select to authenticated using (true);
create policy aliases_insert on public.ingredient_aliases for insert to authenticated
  with check (exists (select 1 from public.ingredients i where i.id = ingredient_id
              and i.household_id is not null and public.is_household_member(i.household_id)));
create policy aliases_delete on public.ingredient_aliases for delete to authenticated
  using (exists (select 1 from public.ingredients i where i.id = ingredient_id
         and i.household_id is not null and public.is_household_member(i.household_id)));

-- ---------------------------------------------------------------------
-- Recetas
-- ---------------------------------------------------------------------
create policy recipes_select on public.recipes for select to authenticated using (
  visibility = 'public' or owner_id = (select auth.uid())
  or (visibility = 'household' and public.is_household_member(household_id)));
create policy recipes_insert on public.recipes for insert to authenticated with check (
  owner_id = (select auth.uid())
  and (household_id is null or public.is_household_member(household_id)));
create policy recipes_update on public.recipes for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid())
              and (household_id is null or public.is_household_member(household_id)));
create policy recipes_delete on public.recipes for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy ri_select on public.recipe_ingredients for select to authenticated
  using (public.can_read_recipe(recipe_id));
create policy ri_insert on public.recipe_ingredients for insert to authenticated
  with check (public.owns_recipe(recipe_id));
create policy ri_update on public.recipe_ingredients for update to authenticated
  using (public.owns_recipe(recipe_id)) with check (public.owns_recipe(recipe_id));
create policy ri_delete on public.recipe_ingredients for delete to authenticated
  using (public.owns_recipe(recipe_id));

create policy steps_select on public.recipe_steps for select to authenticated
  using (public.can_read_recipe(recipe_id));
create policy steps_insert on public.recipe_steps for insert to authenticated
  with check (public.owns_recipe(recipe_id));
create policy steps_update on public.recipe_steps for update to authenticated
  using (public.owns_recipe(recipe_id)) with check (public.owns_recipe(recipe_id));
create policy steps_delete on public.recipe_steps for delete to authenticated
  using (public.owns_recipe(recipe_id));

create policy step_ing_select on public.step_ingredients for select to authenticated
  using (exists (select 1 from public.recipe_steps s where s.id = step_id
                 and public.can_read_recipe(s.recipe_id)));
create policy step_ing_insert on public.step_ingredients for insert to authenticated
  with check (exists (select 1 from public.recipe_steps s where s.id = step_id
                      and public.owns_recipe(s.recipe_id)));
create policy step_ing_delete on public.step_ingredients for delete to authenticated
  using (exists (select 1 from public.recipe_steps s where s.id = step_id
                 and public.owns_recipe(s.recipe_id)));

create policy favorites_own on public.recipe_favorites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy cooking_own on public.cooking_sessions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- Listas y despensa
-- ---------------------------------------------------------------------
create policy lists_all on public.lists for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy list_items_all on public.list_items for all to authenticated
  using (public.can_access_list(list_id)) with check (public.can_access_list(list_id));
create policy list_item_sources_all on public.list_item_sources for all to authenticated
  using (exists (select 1 from public.list_items li where li.id = list_item_id
                 and public.can_access_list(li.list_id)))
  with check (exists (select 1 from public.list_items li where li.id = list_item_id
                      and public.can_access_list(li.list_id)));
create policy pantry_all on public.pantry_items for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- ---------------------------------------------------------------------
-- Storage: fotos de recetas en recipe-images/<user_id>/...
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('recipe-images', 'recipe-images', true)
on conflict (id) do nothing;

create policy recipe_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'recipe-images'
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy recipe_images_update on storage.objects for update to authenticated
  using (bucket_id = 'recipe-images'
         and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy recipe_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'recipe-images'
         and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------
-- Tiempo real
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.lists, public.list_items, public.pantry_items;
alter table public.list_items replica identity full;
