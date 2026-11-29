-- =====================================================================
-- Janariak · 0008 · Recetario público (Cocina / Thermomix)
-- - Las recetas del catálogo no tienen dueño (owner_id null) y son públicas.
-- - Cada receta indica su método (cocina tradicional o Thermomix) y un emoji.
-- - copy_recipe: guarda una copia editable de cualquier receta visible.
-- =====================================================================
alter table public.recipes alter column owner_id drop not null;
alter table public.recipes
  add column if not exists method text not null default 'cocina' check (method in ('cocina', 'thermomix')),
  add column if not exists emoji  text;
create index if not exists recipes_method_idx on public.recipes(method);

-- save_recipe acepta ahora method y emoji
create or replace function public.save_recipe(p_id uuid, p_data jsonb)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id   uuid := p_id;
  v_vis  public.recipe_visibility := coalesce(p_data->>'visibility', 'household')::public.recipe_visibility;
  v_hid  uuid := nullif(p_data->>'household_id', '')::uuid;
  v_met  text := coalesce(nullif(p_data->>'method', ''), 'cocina');
begin
  if auth.uid() is null then raise exception 'Necesitas iniciar sesión'; end if;
  if coalesce(trim(p_data->>'title'), '') = '' then raise exception 'La receta necesita un título'; end if;
  if v_vis = 'household' and v_hid is null then
    select default_household_id into v_hid from public.profiles where id = auth.uid();
  end if;

  if v_id is null then
    insert into public.recipes (title, description, image_path, servings, prep_minutes, cook_minutes,
                                difficulty, tags, source_url, visibility, household_id, method, emoji)
    values (trim(p_data->>'title'), nullif(p_data->>'description', ''), nullif(p_data->>'image_path', ''),
            coalesce((p_data->>'servings')::smallint, 4), (p_data->>'prep_minutes')::smallint,
            (p_data->>'cook_minutes')::smallint, (p_data->>'difficulty')::public.difficulty,
            coalesce(array(select jsonb_array_elements_text(p_data->'tags')), '{}'),
            nullif(p_data->>'source_url', ''), v_vis, v_hid, v_met, nullif(p_data->>'emoji', ''))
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
      household_id = v_hid,
      method = v_met,
      emoji = nullif(p_data->>'emoji', '')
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

-- Copia editable de una receta (del catálogo o compartida) en el hogar del usuario
create or replace function public.copy_recipe(p_recipe_id uuid)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_hid uuid;
  v_id  uuid;
begin
  if auth.uid() is null then raise exception 'Necesitas iniciar sesión'; end if;
  select default_household_id into v_hid from public.profiles where id = auth.uid();

  insert into public.recipes (title, description, image_path, servings, prep_minutes, cook_minutes,
                              difficulty, tags, source_url, visibility, household_id, method, emoji)
  select r.title, r.description, r.image_path, r.servings, r.prep_minutes, r.cook_minutes,
         r.difficulty, r.tags, r.source_url,
         case when v_hid is null then 'private' else 'household' end::public.recipe_visibility,
         v_hid, r.method, r.emoji
    from public.recipes r where r.id = p_recipe_id
  returning id into v_id;
  if v_id is null then raise exception 'Receta no encontrada'; end if;

  insert into public.recipe_ingredients (recipe_id, ingredient_id, quantity, unit_code, preparation,
                                         group_name, is_optional, sort_order)
  select v_id, ingredient_id, quantity, unit_code, preparation, group_name, is_optional, sort_order
    from public.recipe_ingredients where recipe_id = p_recipe_id;

  insert into public.recipe_steps (recipe_id, position, title, instruction, duration_seconds,
                                   temperature_c, speed, reverse_blade, technique)
  select v_id, position, title, instruction, duration_seconds, temperature_c, speed, reverse_blade, technique
    from public.recipe_steps where recipe_id = p_recipe_id;

  return v_id;
end $$;

revoke execute on function public.copy_recipe(uuid) from public, anon;
grant  execute on function public.copy_recipe(uuid) to authenticated;

-- Sugerencias: devuelven también método y emoji
drop function if exists public.suggest_recipes(uuid, int, boolean, int);
create function public.suggest_recipes(
  p_household_id       uuid,
  p_max_missing        int     default 2,
  p_count_pending_list boolean default false,
  p_limit              int     default 30
) returns table (
  recipe_id uuid, title text, image_path text, total_minutes int,
  required_count int, have_count int, missing_count int,
  coverage numeric, missing_ingredient_ids uuid[], method text, emoji text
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
         coalesce(s.missing_ids, '{}'), r.method, r.emoji
    from score s join public.recipes r on r.id = s.recipe_id
   where s.required_count - s.have_count <= p_max_missing
   order by s.required_count - s.have_count,
            s.have_count::numeric / s.required_count desc, r.title
   limit p_limit
$$;
revoke execute on function public.suggest_recipes(uuid, int, boolean, int) from public, anon;
grant  execute on function public.suggest_recipes(uuid, int, boolean, int) to authenticated;
