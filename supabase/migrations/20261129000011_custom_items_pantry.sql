-- =====================================================================
-- Janariak · 0011 · Lo escrito a mano también entra en la despensa
-- Al marcar como comprado un artículo libre (sin producto del catálogo):
--   1. se busca un producto con ese nombre o alias (del hogar o común);
--   2. si no existe, se crea como producto propio del hogar;
--   3. el artículo queda enlazado a ese producto y pasa a la despensa.
-- =====================================================================

-- Encuentra o crea el producto de un hogar para un nombre libre
create or replace function public.resolve_custom_ingredient(
  p_household_id uuid,
  p_name         text,
  p_category_id  smallint default null,
  p_unit_code    text     default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_name text := nullif(trim(p_name), '');
  v_norm text;
  v_id   uuid;
begin
  if v_name is null or p_household_id is null then return null; end if;
  v_norm := public.normalize_name(v_name);

  select i.id into v_id from public.ingredients i
   where i.name_norm = v_norm and (i.household_id = p_household_id or i.household_id is null)
   order by i.household_id nulls last limit 1;
  if v_id is not null then return v_id; end if;

  select a.ingredient_id into v_id from public.ingredient_aliases a
    join public.ingredients i on i.id = a.ingredient_id
   where a.alias_norm = v_norm and (i.household_id = p_household_id or i.household_id is null)
   order by i.household_id nulls last limit 1;
  if v_id is not null then return v_id; end if;

  insert into public.ingredients (name, category_id, default_unit, household_id, icon)
  values (upper(left(v_name, 1)) || substr(v_name, 2),
          coalesce(p_category_id, (select id from public.categories where slug = 'otros')),
          p_unit_code, p_household_id, '🛒')
  on conflict ((coalesce(household_id, '00000000-0000-0000-0000-000000000000'::uuid)), name_norm) do nothing
  returning id into v_id;

  if v_id is null then  -- otra persona lo creó a la vez
    select i.id into v_id from public.ingredients i
     where i.name_norm = v_norm and i.household_id = p_household_id;
  end if;
  return v_id;
end $$;
grant execute on function public.resolve_custom_ingredient(uuid, text, smallint, text) to authenticated;

create or replace function public.on_list_item_checked()
returns trigger language plpgsql set search_path = '' as $$
declare v_hid uuid;
begin
  if new.is_checked and not old.is_checked then
    new.checked_at := now();
    new.checked_by := auth.uid();
    select household_id into v_hid from public.lists where id = new.list_id;
    if new.ingredient_id is null then
      new.ingredient_id := public.resolve_custom_ingredient(v_hid, new.custom_name, new.category_id, new.unit_code);
    end if;
    if new.ingredient_id is not null then
      insert into public.pantry_items as p (household_id, ingredient_id, quantity, unit_code)
      values (v_hid, new.ingredient_id, new.quantity, new.unit_code)
      on conflict (household_id, ingredient_id) do update set
        quantity = case
          when p.quantity is not null and excluded.quantity is not null
            then p.quantity + coalesce(public.convert_qty(excluded.quantity, excluded.unit_code, p.unit_code), 0)
          else coalesce(p.quantity, excluded.quantity) end,
        unit_code = coalesce(p.unit_code, excluded.unit_code);
    end if;
  elsif not new.is_checked and old.is_checked then
    new.checked_at := null;
    new.checked_by := null;
  end if;
  return new;
end $$;

-- Recuperar lo que ya se compró escrito a mano y nunca llegó a la despensa
do $$
declare r record; v_ing uuid;
begin
  for r in
    select distinct on (l.household_id, public.normalize_name(li.custom_name))
           l.household_id, li.custom_name, li.category_id, li.quantity, li.unit_code
      from public.list_items li join public.lists l on l.id = li.list_id
     where li.is_checked and li.ingredient_id is null and nullif(trim(li.custom_name), '') is not null
     order by l.household_id, public.normalize_name(li.custom_name), li.checked_at desc nulls last
  loop
    v_ing := public.resolve_custom_ingredient(r.household_id, r.custom_name, r.category_id, r.unit_code);
    update public.list_items li set ingredient_id = v_ing
      from public.lists l
     where l.id = li.list_id and l.household_id = r.household_id and li.is_checked
       and li.ingredient_id is null
       and public.normalize_name(li.custom_name) = public.normalize_name(r.custom_name);
    insert into public.pantry_items (household_id, ingredient_id, quantity, unit_code)
    values (r.household_id, v_ing, r.quantity, r.unit_code)
    on conflict (household_id, ingredient_id) do nothing;
  end loop;
end $$;
