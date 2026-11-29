-- =====================================================================
-- Janariak · 0007 · Al terminar de cocinar, descontar de la despensa
-- Resta lo que pide la receta (escalado a las raciones cocinadas) de lo
-- que hay en casa. Lo que se agota sale de la despensa. Los básicos
-- (sal, aceite…), lo que está como «hay» sin cantidad y las unidades
-- que no se pueden convertir no se tocan.
-- =====================================================================
create or replace function public.consume_recipe_from_pantry(
  p_recipe_id uuid, p_household_id uuid, p_servings smallint default null
) returns table (ingredient_id uuid, name text, remaining numeric, unit_code text)
language plpgsql security invoker set search_path = '' as $$
declare
  v_base smallint; v_target smallint; r record; v_used numeric; v_left numeric;
begin
  if not public.is_household_member(p_household_id) then raise exception 'Hogar no encontrado'; end if;
  select servings into v_base from public.recipes where id = p_recipe_id;
  if v_base is null then raise exception 'Receta no encontrada'; end if;
  v_target := coalesce(p_servings, v_base);

  for r in
    select ri.ingredient_id as iid, i.name as iname, sum(ri.quantity * v_target / v_base) as qty, ri.unit_code as ru,
           p.id as pid, p.quantity as pq, p.unit_code as pu
      from public.recipe_ingredients ri
      join public.ingredients i on i.id = ri.ingredient_id
      join public.pantry_items p on p.household_id = p_household_id and p.ingredient_id = ri.ingredient_id
     where ri.recipe_id = p_recipe_id and not i.is_staple
       and ri.quantity is not null and p.quantity is not null
     group by ri.ingredient_id, i.name, ri.unit_code, p.id, p.quantity, p.unit_code
  loop
    v_used := public.convert_qty(r.qty, r.ru, r.pu);
    continue when v_used is null;
    -- Puede haber dos líneas del mismo ingrediente: leemos la cantidad actual
    select quantity into v_left from public.pantry_items where id = r.pid;
    continue when v_left is null;
    v_left := round(v_left - v_used, 2);
    if v_left <= 0 then
      delete from public.pantry_items where id = r.pid;
      v_left := 0;
    else
      update public.pantry_items set quantity = v_left, updated_by = auth.uid() where id = r.pid;
    end if;
    ingredient_id := r.iid; name := r.iname; remaining := v_left; unit_code := r.pu;
    return next;
  end loop;
end $$;

revoke execute on function public.consume_recipe_from_pantry(uuid, uuid, smallint) from public, anon;
grant  execute on function public.consume_recipe_from_pantry(uuid, uuid, smallint) to authenticated;
