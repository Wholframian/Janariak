-- =====================================================================
-- Janariak · 0003 · Lógica bidireccional
-- Receta -> lista, despensa -> recetas sugeridas, buscador y compra -> despensa.
-- Todas son security invoker: respetan RLS.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Conversión de unidades (null = unidades incompatibles)
-- ---------------------------------------------------------------------
create or replace function public.convert_qty(q numeric, from_u text, to_u text)
returns numeric language sql stable set search_path = '' as $$
  select case
    when q is null then null
    when from_u is not distinct from to_u then q
    else (select q * f.to_base / t.to_base
            from public.units f join public.units t on t.kind = f.kind
           where f.code = from_u and t.code = to_u
             and f.to_base is not null and t.to_base is not null)
  end
$$;

-- ---------------------------------------------------------------------
-- Marcar como comprado: sella quién y cuándo, y lo suma a la despensa
-- ---------------------------------------------------------------------
create or replace function public.on_list_item_checked()
returns trigger language plpgsql set search_path = '' as $$
declare v_hid uuid;
begin
  if new.is_checked and not old.is_checked then
    new.checked_at := now();
    new.checked_by := auth.uid();
    if new.ingredient_id is not null then
      select household_id into v_hid from public.lists where id = new.list_id;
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

create trigger list_item_checked before update of is_checked on public.list_items
  for each row execute function public.on_list_item_checked();

-- ---------------------------------------------------------------------
-- Dirección A: receta -> lista
-- ---------------------------------------------------------------------
create or replace function public.add_recipe_to_list(
  p_recipe_id        uuid,
  p_list_id          uuid,
  p_servings         smallint default null,
  p_use_pantry       boolean  default true,
  p_include_optional boolean  default false
) returns setof public.list_items
language plpgsql security invoker set search_path = '' as $$
declare
  v_hid uuid; v_base smallint; v_target smallint;
  r record; v_need numeric; v_pq numeric; v_pu text; v_conv numeric;
  v_item public.list_items;
begin
  select household_id into v_hid from public.lists where id = p_list_id;
  if v_hid is null then raise exception 'Lista no encontrada'; end if;
  select servings into v_base from public.recipes where id = p_recipe_id;
  if v_base is null then raise exception 'Receta no encontrada'; end if;
  v_target := coalesce(p_servings, v_base);
  if v_target <= 0 then raise exception 'Las raciones deben ser mayores que 0'; end if;

  -- Evita sumar dos veces la misma receta a una lista
  if exists (select 1 from public.list_item_sources s
             join public.list_items li on li.id = s.list_item_id
             where s.recipe_id = p_recipe_id and li.list_id = p_list_id and not li.is_checked) then
    raise exception 'La receta ya está en esta lista';
  end if;

  for r in
    select ri.ingredient_id, ri.unit_code,
           sum(ri.quantity * v_target / v_base) as qty   -- null = "al gusto"
      from public.recipe_ingredients ri
      join public.ingredients i on i.id = ri.ingredient_id
     where ri.recipe_id = p_recipe_id
       and not i.is_staple
       and (p_include_optional or not ri.is_optional)
     group by ri.ingredient_id, ri.unit_code
  loop
    v_need := r.qty;

    -- 1) Restar la despensa
    if p_use_pantry then
      select p.quantity, p.unit_code into v_pq, v_pu
        from public.pantry_items p
       where p.household_id = v_hid and p.ingredient_id = r.ingredient_id
         and (p.quantity is null or p.quantity > 0);
      if found then
        if v_pq is null or v_need is null then continue; end if;   -- "hay" basta
        v_conv := public.convert_qty(v_pq, v_pu, r.unit_code);
        if v_conv is null then continue; end if;                   -- unidades distintas: cubierto
        v_need := v_need - v_conv;
        if v_need <= 0 then continue; end if;
      end if;
    end if;

    -- 2) Añadir o fusionar con el artículo pendiente
    insert into public.list_items as li (list_id, ingredient_id, quantity, unit_code)
    values (p_list_id, r.ingredient_id, round(v_need, 2), r.unit_code)
    on conflict (list_id, ingredient_id) where not is_checked and ingredient_id is not null
    do update set
      quantity = case
        when li.quantity is null or excluded.quantity is null then coalesce(li.quantity, excluded.quantity)
        else li.quantity + coalesce(public.convert_qty(excluded.quantity, excluded.unit_code, li.unit_code), 0)
      end,
      note = case
        when li.quantity is not null and excluded.quantity is not null
             and public.convert_qty(excluded.quantity, excluded.unit_code, li.unit_code) is null
        then concat_ws(' · ', li.note, '+ ' || excluded.quantity || ' ' || coalesce(excluded.unit_code, ''))
        else li.note
      end
    returning * into v_item;

    insert into public.list_item_sources (list_item_id, recipe_id, servings)
    values (v_item.id, p_recipe_id, v_target) on conflict do nothing;

    return next v_item;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Vista previa: estado de cada ingrediente de una receta
-- ---------------------------------------------------------------------
create or replace function public.recipe_availability(
  p_recipe_id uuid, p_household_id uuid, p_servings smallint default null
) returns table (
  recipe_ingredient_id uuid, ingredient_id uuid, name text, quantity numeric,
  unit_code text, is_optional boolean, group_name text,
  status text   -- 'staple' | 'pantry' | 'in_list' | 'missing'
)
language sql stable security invoker set search_path = '' as $$
  select ri.id, i.id, i.name,
         round(ri.quantity * coalesce(p_servings, r.servings) / r.servings, 2),
         ri.unit_code, ri.is_optional, ri.group_name,
         case
           when i.is_staple then 'staple'
           when exists (select 1 from public.pantry_items p
                        where p.household_id = p_household_id and p.ingredient_id = i.id
                          and (p.quantity is null or p.quantity > 0)) then 'pantry'
           when exists (select 1 from public.list_items li join public.lists l on l.id = li.list_id
                        where l.household_id = p_household_id and li.ingredient_id = i.id
                          and not li.is_checked) then 'in_list'
           else 'missing'
         end
    from public.recipe_ingredients ri
    join public.recipes r     on r.id = ri.recipe_id
    join public.ingredients i on i.id = ri.ingredient_id
   where ri.recipe_id = p_recipe_id
   order by ri.group_name nulls first, ri.sort_order
$$;

-- ---------------------------------------------------------------------
-- Dirección B: despensa -> recetas sugeridas
-- ---------------------------------------------------------------------
create or replace function public.suggest_recipes(
  p_household_id       uuid,
  p_max_missing        int     default 2,
  p_count_pending_list boolean default false,
  p_limit              int     default 30
) returns table (
  recipe_id uuid, title text, image_path text, total_minutes int,
  required_count int, have_count int, missing_count int,
  coverage numeric, missing_ingredient_ids uuid[]
)
language sql stable security invoker set search_path = '' as $$
  with have as (
    select ingredient_id from public.pantry_items
     where household_id = p_household_id and (quantity is null or quantity > 0)
    union
    select li.ingredient_id
      from public.list_items li join public.lists l on l.id = li.list_id
     where p_count_pending_list and l.household_id = p_household_id
       and l.archived_at is null and li.ingredient_id is not null and not li.is_checked
  ),
  candidates as (
    select distinct ri.recipe_id from public.recipe_ingredients ri
    join have h on h.ingredient_id = ri.ingredient_id
  ),
  req as (
    select distinct ri.recipe_id, ri.ingredient_id
      from public.recipe_ingredients ri
      join candidates c on c.recipe_id = ri.recipe_id
      join public.ingredients i on i.id = ri.ingredient_id
     where not ri.is_optional and not i.is_staple
  ),
  score as (
    select req.recipe_id,
           count(*)::int as required_count,
           count(h.ingredient_id)::int as have_count,
           array_agg(req.ingredient_id) filter (where h.ingredient_id is null) as missing_ids
      from req left join have h on h.ingredient_id = req.ingredient_id
     group by req.recipe_id
  )
  select r.id, r.title, r.image_path,
         coalesce(r.prep_minutes, 0) + coalesce(r.cook_minutes, 0),
         s.required_count, s.have_count, s.required_count - s.have_count,
         round(s.have_count::numeric / s.required_count, 2),
         coalesce(s.missing_ids, '{}')
    from score s join public.recipes r on r.id = s.recipe_id
   where s.required_count - s.have_count <= p_max_missing
   order by s.required_count - s.have_count,
            s.have_count::numeric / s.required_count desc, r.title
   limit p_limit
$$;

-- ---------------------------------------------------------------------
-- Buscador de ingredientes (nombre o alias, tolerante a errores)
-- ---------------------------------------------------------------------
create or replace function public.search_ingredients(p_q text, p_household_id uuid, p_limit int default 10)
returns table (id uuid, name text, category_id smallint, icon text, default_unit text, score real)
language sql stable security invoker set search_path = 'extensions' as $$
  with q as (select public.normalize_name(p_q) as t),
  hits as (
    select i.id, similarity(i.name_norm, q.t) + case when i.name_norm like q.t || '%' then 0.5 else 0 end as s
      from public.ingredients i, q
     where (i.household_id is null or i.household_id = p_household_id)
       and (i.name_norm % q.t or i.name_norm like '%' || q.t || '%')
    union all
    select a.ingredient_id, similarity(a.alias_norm, q.t) + case when a.alias_norm like q.t || '%' then 0.5 else 0 end
      from public.ingredient_aliases a, q
     where a.alias_norm % q.t or a.alias_norm like '%' || q.t || '%'
  )
  select i.id, i.name, i.category_id, i.icon, i.default_unit, max(h.s)::real
    from hits h join public.ingredients i on i.id = h.id
   where i.household_id is null or i.household_id = p_household_id
   group by i.id, i.name, i.category_id, i.icon, i.default_unit
   order by max(h.s) desc, i.name
   limit p_limit
$$;
