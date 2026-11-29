-- =====================================================================
-- Janariak · 0006 · Guardar una receta completa de una vez
-- Receta + ingredientes + pasos en una sola transacción (crear o editar).
-- security invoker: las políticas RLS deciden quién puede guardar.
-- =====================================================================
create or replace function public.save_recipe(p_id uuid, p_data jsonb)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id   uuid := p_id;
  v_vis  public.recipe_visibility := coalesce(p_data->>'visibility', 'household')::public.recipe_visibility;
  v_hid  uuid := nullif(p_data->>'household_id', '')::uuid;
begin
  if auth.uid() is null then raise exception 'Necesitas iniciar sesión'; end if;
  if coalesce(trim(p_data->>'title'), '') = '' then raise exception 'La receta necesita un título'; end if;
  if v_vis = 'household' and v_hid is null then
    select default_household_id into v_hid from public.profiles where id = auth.uid();
  end if;

  if v_id is null then
    insert into public.recipes (title, description, image_path, servings, prep_minutes, cook_minutes,
                                difficulty, tags, source_url, visibility, household_id)
    values (trim(p_data->>'title'), nullif(p_data->>'description', ''), nullif(p_data->>'image_path', ''),
            coalesce((p_data->>'servings')::smallint, 4), (p_data->>'prep_minutes')::smallint,
            (p_data->>'cook_minutes')::smallint, (p_data->>'difficulty')::public.difficulty,
            coalesce(array(select jsonb_array_elements_text(p_data->'tags')), '{}'),
            nullif(p_data->>'source_url', ''), v_vis, v_hid)
    returning id into v_id;
  else
    update public.recipes set
      title = trim(p_data->>'title'),
      description = nullif(p_data->>'description', ''),
      image_path = nullif(p_data->>'image_path', ''),
      servings = coalesce((p_data->>'servings')::smallint, servings),
      prep_minutes = (p_data->>'prep_minutes')::smallint,
      cook_minutes = (p_data->>'cook_minutes')::smallint,
      difficulty = (p_data->>'difficulty')::public.difficulty,
      tags = coalesce(array(select jsonb_array_elements_text(p_data->'tags')), '{}'),
      source_url = nullif(p_data->>'source_url', ''),
      visibility = v_vis,
      household_id = v_hid
    where id = v_id;
    if not found then raise exception 'Receta no encontrada'; end if;
    delete from public.recipe_ingredients where recipe_id = v_id;
    delete from public.recipe_steps where recipe_id = v_id;
  end if;

  insert into public.recipe_ingredients (recipe_id, ingredient_id, quantity, unit_code, preparation,
                                         group_name, is_optional, sort_order)
  select v_id, (x->>'ingredient_id')::uuid, (x->>'quantity')::numeric, nullif(x->>'unit_code', ''),
         nullif(x->>'preparation', ''), nullif(x->>'group_name', ''),
         coalesce((x->>'is_optional')::boolean, false), (n - 1)::smallint
    from jsonb_array_elements(coalesce(p_data->'ingredients', '[]')) with ordinality as t(x, n);

  insert into public.recipe_steps (recipe_id, position, title, instruction, duration_seconds,
                                   temperature_c, speed, reverse_blade, technique)
  select v_id, (row_number() over (order by n))::smallint, nullif(x->>'title', ''), trim(x->>'instruction'),
         (x->>'duration_seconds')::integer, (x->>'temperature_c')::smallint, nullif(x->>'speed', ''),
         coalesce((x->>'reverse_blade')::boolean, false), nullif(x->>'technique', '')
    from jsonb_array_elements(coalesce(p_data->'steps', '[]')) with ordinality as t(x, n)
   where coalesce(trim(x->>'instruction'), '') <> '';

  return v_id;
end $$;

revoke execute on function public.save_recipe(uuid, jsonb) from public, anon;
grant  execute on function public.save_recipe(uuid, jsonb) to authenticated;
