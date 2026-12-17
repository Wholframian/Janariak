-- =====================================================================
-- Janariak · pruebas de base de datos
-- Se ejecuta con psql contra una base con las migraciones y seed.sql
-- aplicados (por ejemplo, la local de `supabase start`). Todo ocurre en
-- una transacción que se deshace al final: no deja datos.
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/db_test.sql
-- =====================================================================
\set QUIET on
begin;

-- 0. Permisos: se quitan los permisos por defecto de Supabase (como en los
-- proyectos nuevos de la nube) y se aplican solo los de la migración 0005.
-- Si a 0005 le falta algo, las pruebas siguientes fallan con "permission denied".
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
\ir ../migrations/20261129000005_grants.sql

-- Dos usuarios de prueba: Ana y Bruno
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@test.local',   '{"name":"Ana"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bruno@test.local', '{"name":"Bruno"}');

-- Utilidad: actuar como un usuario autenticado
create or replace function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', uid::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on function pg_temp.login(uuid) to authenticated;

-- 1. El alta crea perfil, hogar y lista por defecto -------------------
do $$
declare v_hid uuid; v_list uuid;
begin
  select default_household_id into v_hid from public.profiles where id = '00000000-0000-0000-0000-00000000000a';
  assert v_hid is not null, 'Ana debería tener hogar por defecto';
  select id into v_list from public.lists where household_id = v_hid and is_default;
  assert v_list is not null, 'Ana debería tener una lista por defecto';
  assert (select role from public.household_members where household_id = v_hid
          and user_id = '00000000-0000-0000-0000-00000000000a') = 'owner', 'Ana debería ser propietaria';
  perform set_config('test.ana_hid', v_hid::text, true);
  perform set_config('test.ana_list', v_list::text, true);
end $$;

-- 2. Ana crea una receta y llena su despensa ----------------------------
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000a'); end $$;
do $$
declare v_r uuid; v_hid uuid := current_setting('test.ana_hid')::uuid;
  ing_id uuid;
begin
  assert (select count(*) from public.lists) = 1, 'Ana solo debería ver su lista';
  assert (select count(*) from public.categories) >= 10, 'Las categorías deberían ser legibles';

  insert into public.recipes (household_id, title, servings, prep_minutes, cook_minutes)
  values (v_hid, 'Espaguetis con tomate', 4, 10, 20) returning id into v_r;
  perform set_config('test.recipe', v_r::text, true);

  insert into public.recipe_ingredients (recipe_id, ingredient_id, quantity, unit_code, is_optional, sort_order)
  select v_r, i.id, v.qty, v.unit, v.opt, v.ord
    from (values ('Tomate', 4::numeric, 'ud', false, 1),
                 ('Cebolla', 1, 'ud', false, 2),
                 ('Ajo', 2, 'diente', false, 3),
                 ('Espaguetis', 400, 'g', false, 4),
                 ('Aceite de oliva', 30, 'ml', false, 5),
                 ('Sal', null, 'pizca', false, 6),
                 ('Queso parmesano', 40, 'g', true, 7)) v(name, qty, unit, opt, ord)
    join public.ingredients i on i.name = v.name and i.household_id is null;
  assert (select count(*) from public.recipe_ingredients where recipe_id = v_r) = 7, 'La receta debería tener 7 ingredientes';

  insert into public.recipe_steps (recipe_id, position, instruction, duration_seconds, temperature_c, speed)
  values (v_r, 1, 'Sofríe la cebolla y el ajo', 300, 120, 'cuchara'),
         (v_r, 2, 'Añade el tomate y cocina', 900, 100, '1'),
         (v_r, 3, 'Cuece la pasta y mezcla', 600, null, null);

  -- Despensa: 2 cebollas y 0,2 kg de espaguetis
  insert into public.pantry_items (household_id, ingredient_id, quantity, unit_code)
  select v_hid, i.id, v.qty, v.unit
    from (values ('Cebolla', 2::numeric, 'ud'), ('Espaguetis', 0.2, 'kg')) v(name, qty, unit)
    join public.ingredients i on i.name = v.name and i.household_id is null;
end $$;

-- 3. Vista previa de disponibilidad -------------------------------------
do $$
declare v_r uuid := current_setting('test.recipe')::uuid; v_hid uuid := current_setting('test.ana_hid')::uuid;
begin
  assert (select status from public.recipe_availability(v_r, v_hid, 2::smallint) where name = 'Cebolla') = 'pantry', 'Cebolla debería estar en la despensa';
  assert (select status from public.recipe_availability(v_r, v_hid, 2::smallint) where name = 'Tomate') = 'missing', 'Tomate debería faltar';
  assert (select status from public.recipe_availability(v_r, v_hid, 2::smallint) where name = 'Sal') = 'staple', 'La sal es un básico';
  assert (select quantity from public.recipe_availability(v_r, v_hid, 2::smallint) where name = 'Tomate') = 2, 'Para 2 raciones, 2 tomates';
end $$;

-- 4. Dirección A: añadir la receta (2 raciones) a la lista --------------
do $$
declare v_r uuid := current_setting('test.recipe')::uuid; v_list uuid := current_setting('test.ana_list')::uuid;
  n int;
begin
  select count(*) into n from public.add_recipe_to_list(v_r, v_list, 2::smallint);
  -- Faltan: 2 tomates y 1 diente de ajo. Cebolla y espaguetis están cubiertos
  -- por la despensa (200 g = 0,2 kg); aceite y sal son básicos; el queso es opcional.
  assert n = 2, format('Deberían añadirse 2 artículos, se añadieron %s', n);
  assert (select li.quantity from public.list_items li join public.ingredients i on i.id = li.ingredient_id
          where li.list_id = v_list and i.name = 'Tomate') = 2, 'Deberían ser 2 tomates';
  assert (select li.quantity from public.list_items li join public.ingredients i on i.id = li.ingredient_id
          where li.list_id = v_list and i.name = 'Ajo') = 1, 'Debería ser 1 diente de ajo';
  assert (select count(*) from public.list_item_sources where recipe_id = v_r) = 2, 'Cada artículo recuerda su receta';

  -- Volver a añadirla debe fallar
  begin
    perform public.add_recipe_to_list(v_r, v_list, 2::smallint);
    assert false, 'Añadir dos veces la misma receta debería fallar';
  exception when raise_exception then
    assert sqlerrm like 'La receta ya está%', sqlerrm;
  end;
end $$;

-- 5. Fusionar: un tomate añadido a mano se suma al de la receta ---------
do $$
declare v_list uuid := current_setting('test.ana_list')::uuid; v_tomate uuid;
begin
  select id into v_tomate from public.ingredients where name = 'Tomate' and household_id is null;
  insert into public.list_items (list_id, ingredient_id, quantity, unit_code)
  values (v_list, v_tomate, 1, 'ud')
  on conflict (list_id, ingredient_id) where not is_checked and ingredient_id is not null
  do update set quantity = public.list_items.quantity + excluded.quantity;
  assert (select quantity from public.list_items where list_id = v_list and ingredient_id = v_tomate) = 3,
    'El tomate debería fusionarse en un solo artículo con 3 ud';
end $$;

-- 5b. add_list_item fusiona ingredientes y artículos libres ------------
do $$
declare v_list uuid := current_setting('test.ana_list')::uuid; v_leche uuid; a public.list_items; b public.list_items;
begin
  select id into v_leche from public.ingredients where name = 'Leche' and household_id is null;
  a := public.add_list_item(v_list, v_leche, null, 1, 'l');
  b := public.add_list_item(v_list, v_leche, null, 500, 'ml');
  assert a.id = b.id, 'La leche debería fusionarse en el mismo artículo';
  assert b.quantity = 1.5, format('Deberían ser 1,5 l, son %s', b.quantity);
  a := public.add_list_item(v_list, null, 'Regalo para Ana');
  b := public.add_list_item(v_list, null, '  regalo para ana ');
  assert a.id = b.id, 'Los artículos libres con el mismo nombre se fusionan';
  begin
    perform public.add_list_item(v_list);
    assert false, 'Sin ingrediente ni nombre debería fallar';
  exception when raise_exception then null;
  end;
end $$;

-- 6. Comprar pasa a la despensa ------------------------------------------
do $$
declare v_list uuid := current_setting('test.ana_list')::uuid; v_hid uuid := current_setting('test.ana_hid')::uuid;
  v_tomate uuid;
begin
  select id into v_tomate from public.ingredients where name = 'Tomate' and household_id is null;
  update public.list_items set is_checked = true where list_id = v_list and ingredient_id = v_tomate;
  assert (select checked_by from public.list_items where list_id = v_list and ingredient_id = v_tomate)
         = '00000000-0000-0000-0000-00000000000a', 'Debería guardarse quién lo compró';
  assert (select quantity from public.pantry_items where household_id = v_hid and ingredient_id = v_tomate) = 3,
    'Los 3 tomates deberían estar en la despensa';
end $$;

-- 6b. Lo escrito a mano también entra en la despensa ----------------------
do $$
declare v_list uuid := current_setting('test.ana_list')::uuid; v_hid uuid := current_setting('test.ana_hid')::uuid;
  v_a uuid; v_b uuid; v_ing uuid;
begin
  insert into public.list_items (list_id, custom_name, quantity, unit_code)
  values (v_list, 'Cosa rara de prueba', 2, 'ud') returning id into v_a;
  insert into public.list_items (list_id, custom_name) values (v_list, 'monsters') returning id into v_b;
  update public.list_items set is_checked = true where id in (v_a, v_b);

  select ingredient_id into v_ing from public.list_items where id = v_a;
  assert v_ing is not null, 'El artículo libre debería quedar enlazado a un producto';
  assert (select household_id from public.ingredients where id = v_ing) = v_hid, 'Se crea como producto del hogar';
  assert (select quantity from public.pantry_items where household_id = v_hid and ingredient_id = v_ing) = 2,
    'El artículo libre debería entrar en la despensa';

  select ingredient_id into v_ing from public.list_items where id = v_b;
  assert (select name from public.ingredients where id = v_ing) = 'Monster', '«monsters» debería reconocerse como Monster';
  assert exists (select 1 from public.pantry_items where household_id = v_hid and ingredient_id = v_ing),
    'Monster debería estar en la despensa';
end $$;

-- 7. Dirección B: sugerencias --------------------------------------------
do $$
declare v_hid uuid := current_setting('test.ana_hid')::uuid; s record;
begin
  select * into s from public.suggest_recipes(v_hid, 2) where title = 'Espaguetis con tomate';
  assert found, 'La receta debería sugerirse';
  -- Requeridos (sin básicos ni opcionales): tomate, cebolla, ajo, espaguetis = 4; falta el ajo
  assert s.required_count = 4, format('Requeridos: %s', s.required_count);
  assert s.missing_count = 1, format('Faltantes: %s', s.missing_count);
  assert (select count(*) from public.suggest_recipes(v_hid, 0) where title = 'Espaguetis con tomate') = 0, 'Con 0 faltantes no debería sugerirse';
  -- Contando lo pendiente en la lista (el ajo), ya no falta nada
  assert (select missing_count from public.suggest_recipes(v_hid, 0, true) where title = 'Espaguetis con tomate') = 0,
    'Con la lista pendiente no debería faltar nada';
end $$;

-- 8. Buscador -------------------------------------------------------------
do $$
declare v_hid uuid := current_setting('test.ana_hid')::uuid;
begin
  assert (select name from public.search_ingredients('tomates', v_hid) limit 1) = 'Tomate', 'Alias en plural';
  assert (select name from public.search_ingredients('cebola', v_hid) limit 1) = 'Cebolla', 'Tolera erratas';
  assert (select name from public.search_ingredients('champinon', v_hid) limit 1) = 'Champiñones', 'Ignora acentos';
end $$;

-- 8b. save_recipe: crear y editar una receta completa --------------------
reset role;
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000a'); end $$;
do $$
declare v_id uuid; v_tom uuid; v_ajo uuid;
begin
  select id into v_tom from public.ingredients where name = 'Tomate' and household_id is null;
  select id into v_ajo from public.ingredients where name = 'Ajo' and household_id is null;
  v_id := public.save_recipe(null, jsonb_build_object(
    'title', ' Salsa de tomate ', 'servings', 2, 'cook_minutes', 20,
    'ingredients', jsonb_build_array(
      jsonb_build_object('ingredient_id', v_tom, 'quantity', 4, 'unit_code', 'ud'),
      jsonb_build_object('ingredient_id', v_ajo, 'quantity', 1, 'unit_code', 'diente', 'is_optional', true)),
    'steps', jsonb_build_array(
      jsonb_build_object('instruction', 'Picar el ajo'),
      jsonb_build_object('instruction', '  '),
      jsonb_build_object('instruction', 'Sofreír y añadir el tomate', 'duration_seconds', 900))));
  assert (select title from public.recipes where id = v_id) = 'Salsa de tomate', 'título recortado';
  assert (select household_id from public.recipes where id = v_id) = current_setting('test.ana_hid')::uuid,
         'la receta va al hogar por defecto';
  assert (select count(*) from public.recipe_ingredients where recipe_id = v_id) = 2, '2 ingredientes';
  assert (select array_agg(position order by position) from public.recipe_steps where recipe_id = v_id) = '{1,2}',
         'pasos vacíos descartados y numerados';
  perform public.save_recipe(v_id, jsonb_build_object('title', 'Salsa rápida', 'servings', 3,
    'ingredients', jsonb_build_array(jsonb_build_object('ingredient_id', v_tom, 'quantity', 6, 'unit_code', 'ud')),
    'steps', jsonb_build_array(jsonb_build_object('instruction', 'Triturar'))));
  assert (select servings from public.recipes where id = v_id) = 3, 'raciones editadas';
  assert (select count(*) from public.recipe_ingredients where recipe_id = v_id) = 1, 'ingredientes reemplazados';
  assert (select count(*) from public.recipe_steps where recipe_id = v_id) = 1, 'pasos reemplazados';
  begin
    perform public.save_recipe(null, '{"title": ""}');
    assert false, 'sin título debería fallar';
  exception when raise_exception then
    assert sqlerrm = 'La receta necesita un título', sqlerrm;
  end;
  delete from public.recipes where id = v_id;
end $$;

-- 8c. Al terminar de cocinar se descuenta de la despensa -----------------
-- (se deshace al final del bloque para no afectar a las pruebas siguientes)
do $$
declare v_hid uuid := current_setting('test.ana_hid')::uuid; v_r uuid := current_setting('test.recipe')::uuid;
  v_n int;
begin
  begin
    select count(*) into v_n from public.consume_recipe_from_pantry(v_r, v_hid, 2::smallint);
    assert v_n = 3, format('3 ingredientes descontados, no %s', v_n);
    assert (select p.quantity from public.pantry_items p join public.ingredients i on i.id = p.ingredient_id
             where p.household_id = v_hid and i.name = 'Tomate') = 1, 'quedan 3 - 2 = 1 tomates';
    assert (select p.quantity from public.pantry_items p join public.ingredients i on i.id = p.ingredient_id
             where p.household_id = v_hid and i.name = 'Cebolla') = 1.5, 'quedan 2 - 0,5 = 1,5 cebollas';
    assert not exists (select 1 from public.pantry_items p join public.ingredients i on i.id = p.ingredient_id
             where p.household_id = v_hid and i.name = 'Espaguetis'), '200 g de 0,2 kg: se acaban';
    raise exception 'deshacer-8c';
  exception when raise_exception then
    assert sqlerrm = 'deshacer-8c', sqlerrm;
  end;
  assert (select count(*) from public.pantry_items where household_id = v_hid) >= 3, 'la despensa vuelve a su estado';
end $$;

-- 9. Aislamiento: Bruno no ve nada de Ana --------------------------------
reset role;
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000b'); end $$;
do $$
declare v_r uuid := current_setting('test.recipe')::uuid; v_list uuid := current_setting('test.ana_list')::uuid;
begin
  assert (select count(*) from public.lists) = 1, 'Bruno solo debería ver su propia lista';
  assert (select count(*) from public.recipes where visibility <> 'public') = 0, 'Bruno no debería ver la receta de Ana';
  -- Recetario público: visible para todos, de solo lectura, y se puede copiar
  assert (select count(*) from public.recipes where visibility = 'public' and method = 'cocina') >= 30, 'recetario de cocina';
  assert (select count(*) from public.recipes where visibility = 'public' and method = 'thermomix') >= 30, 'recetario Thermomix';
  assert not exists (select 1 from public.recipes r where visibility = 'public'
                      and (not exists (select 1 from public.recipe_ingredients where recipe_id = r.id)
                           or not exists (select 1 from public.recipe_steps where recipe_id = r.id))),
         'cada receta del catálogo tiene ingredientes y pasos';
  assert exists (select 1 from public.recipe_steps s join public.recipes r on r.id = s.recipe_id
                  where r.method = 'thermomix' and s.technique = 'varoma' and s.temperature_c = 120), 'pasos Varoma';
  update public.recipes set title = 'hackeada' where visibility = 'public';
  assert not exists (select 1 from public.recipes where title = 'hackeada'), 'el catálogo no se puede editar';
  declare v_c uuid; v_src uuid := md5('janariak:Gazpacho andaluz')::uuid;
  begin
    v_c := public.copy_recipe(v_src);
    assert (select owner_id from public.recipes where id = v_c) = '00000000-0000-0000-0000-00000000000b', 'la copia es de Bruno';
    assert (select method from public.recipes where id = v_c) = 'thermomix', 'la copia conserva el método';
    assert (select count(*) from public.recipe_ingredients where recipe_id = v_c)
         = (select count(*) from public.recipe_ingredients where recipe_id = v_src), 'la copia tiene los ingredientes';
    assert (select count(*) from public.recipe_steps where recipe_id = v_c)
         = (select count(*) from public.recipe_steps where recipe_id = v_src), 'la copia tiene los pasos';
    delete from public.recipes where id = v_c;
  end;
  assert (select count(*) from public.pantry_items) = 0, 'Bruno no debería ver la despensa de Ana';
  assert (select count(*) from public.profiles) = 1, 'Bruno solo debería ver su perfil';
  begin
    perform public.add_recipe_to_list(v_r, v_list);
    assert false, 'Bruno no debería poder añadir a la lista de Ana';
  exception when raise_exception then
    assert sqlerrm in ('Lista no encontrada', 'Receta no encontrada'), sqlerrm;
  end;
  begin
    perform public.add_list_item(v_list, null, 'Intruso');
    assert false, 'Bruno no debería poder añadir artículos a la lista de Ana';
  exception when raise_exception then
    assert sqlerrm = 'Lista no encontrada', sqlerrm;
  end;
  begin
    perform public.consume_recipe_from_pantry(v_r, current_setting('test.ana_hid')::uuid);
    assert false, 'Bruno no debería poder tocar la despensa de Ana';
  exception when raise_exception then
    assert sqlerrm = 'Hogar no encontrado', sqlerrm;
  end;
  begin
    perform public.save_recipe(v_r, '{"title": "Robada"}');
    assert false, 'Bruno no debería poder editar la receta de Ana';
  exception when raise_exception then
    assert sqlerrm = 'Receta no encontrada', sqlerrm;
  end;
  update public.list_items set is_checked = false where list_id = v_list;
  begin
    insert into public.household_members (household_id, user_id)
    values (current_setting('test.ana_hid')::uuid, '00000000-0000-0000-0000-00000000000b');
    assert false, 'Bruno no debería poder unirse sin invitación';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 10. Invitación: Ana invita, Bruno entra y ve la lista ------------------
reset role;
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000a'); end $$;
do $$
declare v_code text;
begin
  insert into public.household_invites (household_id) values (current_setting('test.ana_hid')::uuid)
  returning code into v_code;
  perform set_config('test.code', v_code, true);
end $$;

reset role;
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000b'); end $$;
do $$
begin
  assert public.accept_invite(current_setting('test.code')) = current_setting('test.ana_hid')::uuid, 'Bruno debería unirse';
  assert (select default_household_id from public.profiles where id = auth.uid()) = current_setting('test.ana_hid')::uuid,
         'al aceptar la invitación, Bruno pasa a usar el hogar de Ana';
  -- Su «Mi casa» del alta estaba sin usar: se borra al entrar en el de Ana
  assert (select count(*) from public.household_members where user_id = auth.uid()) = 1, 'el hogar vacío de Bruno se borra';
  assert (select count(*) from public.lists) = 1, 'Bruno debería ver la lista de Ana';
  assert (select count(*) from public.recipes where visibility <> 'public') = 1, 'Bruno debería ver la receta del hogar';
  assert (select count(*) from public.profiles) = 2, 'Bruno debería ver el perfil de Ana';
  -- Volver a abrir el enlace siendo ya del hogar no da error ni gasta nada
  assert public.accept_invite(current_setting('test.code')) = current_setting('test.ana_hid')::uuid, 'ya es del hogar';
  begin
    perform public.leave_household(current_setting('test.ana_hid')::uuid);
    assert false, 'No se puede salir del único hogar';
  exception when raise_exception then null;
  end;
end $$;

-- 10b. Otra persona no puede usar una invitación ya usada; salir de un hogar ----
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000c', 'carla@test.local', '{"name":"Carla"}');
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000c'); end $$;
do $$
declare v_own uuid; v_code text;
begin
  begin
    perform public.accept_invite(current_setting('test.code'));
    assert false, 'Una invitación no se puede usar dos veces';
  exception when raise_exception then null;
  end;
  -- Carla usa su hogar (añade algo a su lista): al unirse al de Ana, el suyo se queda
  select default_household_id into v_own from public.profiles where id = auth.uid();
  perform public.add_list_item((select id from public.lists where household_id = v_own), null, 'Cosa rara de Carla', null, null, null);
  -- Al comprarla se convierte en un producto propio de su hogar (y pasa a su despensa)
  update public.list_items set is_checked = true where custom_name = 'Cosa rara de Carla';
  assert exists (select 1 from public.ingredients where household_id = v_own), 'producto propio de Carla';
  perform set_config('test.carla_hid', v_own::text, true);
end $$;
reset role;
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000a'); end $$;
do $$
declare v_code text;
begin
  insert into public.household_invites (household_id) values (current_setting('test.ana_hid')::uuid) returning code into v_code;
  perform set_config('test.code2', v_code, true);
end $$;
reset role;
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000c'); end $$;
do $$
declare v_own uuid := current_setting('test.carla_hid')::uuid;
begin
  perform public.accept_invite(current_setting('test.code2'));
  assert (select count(*) from public.household_members where user_id = auth.uid()) = 2, 'el hogar usado de Carla se queda';
  -- Carla sale del de Ana: vuelve al suyo y deja de ver el de Ana
  assert public.leave_household(current_setting('test.ana_hid')::uuid) = v_own, 'vuelve a su hogar';
  assert (select default_household_id from public.profiles where id = auth.uid()) = v_own, 'su hogar activo es el suyo';
  assert not exists (select 1 from public.lists where household_id = current_setting('test.ana_hid')::uuid), 'ya no ve las listas de Ana';
end $$;
reset role;
do $$
begin
  assert exists (select 1 from public.family_members where household_id = current_setting('test.ana_hid')::uuid
                  and user_id = '00000000-0000-0000-0000-00000000000c' and archived), 'su ficha de familia queda archivada';
  -- Si Carla borra su cuenta, su hogar (con un producto propio en la lista) se borra sin error
  delete from auth.users where id = '00000000-0000-0000-0000-00000000000c';
  set constraints all immediate;
  assert not exists (select 1 from public.households where id = current_setting('test.carla_hid')::uuid), 'hogar borrado con la cuenta';
end $$;

-- 11. Avisos al móvil ----------------------------------------------------
reset role;
insert into private.app_config (key, value) values ('notify_url', 'http://avisos.invalid/notify')
on conflict (key) do update set value = excluded.value;
do $$ begin perform set_config('test.q0', (select count(*) from net.http_request_queue)::text, true); end $$;
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000a'); end $$;
do $$
declare v_list uuid := current_setting('test.ana_list')::uuid; v_id uuid;
begin
  perform public.save_push_subscription('https://push.example/ana', 'p', 'a', 'test');
  assert (select count(*) from public.push_subscriptions) = 1, 'Ana ve su suscripción';
  insert into public.list_items (list_id, custom_name) values (v_list, 'Velas'), (v_list, 'Globos');
  select id into v_id from public.list_items where custom_name = 'Velas';
  update public.list_items set is_checked = true where id = v_id;
  update public.list_items set quantity = 2 where custom_name = 'Globos';  -- no cambia el estado: sin aviso
  begin
    perform public.push_secret();
    assert false, 'un usuario no puede leer el secreto';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
do $$
declare v_n int := (select count(*) from net.http_request_queue) - current_setting('test.q0')::int;
begin
  assert v_n = 2, format('Se esperaban 2 avisos (1 por añadir 2 cosas y 1 por comprar), hay %s', v_n);
  assert (select count(*) from net.http_request_queue where url = 'http://avisos.invalid/notify'
           and headers->>'x-janariak-secret' = (select value from private.app_config where key = 'notify_secret')) >= 2,
         'los avisos llevan la URL y el secreto';
end $$;
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000b'); end $$;
do $$ begin
  assert (select count(*) from public.push_subscriptions) = 0, 'Bruno no ve las suscripciones de Ana';
end $$;


-- 12. Borrar usuarios desde el panel
reset role;
do $$
declare v_uid uuid := gen_random_uuid(); v_hid uuid; v_other uuid;
begin
  insert into auth.users (id, email) values (v_uid, 'borrar@test.local');
  select default_household_id into v_hid from public.profiles where id = v_uid;
  if v_hid is null then raise exception 'sin hogar por defecto'; end if;
  insert into public.household_invites (household_id, created_by) values (v_hid, v_uid);
  -- Un hogar compartido con otra persona no debe desaparecer.
  select id into v_other from public.households where created_by <> v_uid limit 1;
  insert into public.household_members (household_id, user_id, role) values (v_other, v_uid, 'member');
  delete from auth.users where id = v_uid;
  if exists (select 1 from public.households where id = v_hid) then raise exception 'el hogar vacío no se borró'; end if;
  if not exists (select 1 from public.households where id = v_other) then raise exception 'se borró un hogar compartido'; end if;
end $$;


-- 13. Familia, tareas y puntos ------------------------------------------
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000c', 'carla@test.local', '{"name":"Carla"}');
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000a'); end $$;
do $$
declare v_hid uuid := current_setting('test.ana_hid')::uuid; v_kid uuid; v_chore uuid; v_reward uuid; v_ana uuid;
begin
  -- Ana y Bruno (que entró con la invitación) ya son personas del hogar
  assert (select count(*) from public.family_members where household_id = v_hid and user_id is not null) = 2,
         'Ana y Bruno deberían tener su persona en la familia';
  select id into v_ana from public.family_members where household_id = v_hid
     and user_id = '00000000-0000-0000-0000-00000000000a';
  assert (select name from public.family_members where id = v_ana) = 'Ana', 'la persona lleva el nombre del perfil';

  insert into public.family_members (household_id, name, emoji, is_child)
  values (v_hid, 'Ane', '🦄', true) returning id into v_kid;

  insert into public.chores (household_id, title, points, assignee_id, repeat_kind, weekdays)
  values (v_hid, 'Poner la mesa', 15, v_kid, 'weekly', '{1,3,5}') returning id into v_chore;

  -- El hogar y los puntos los pone la base de datos, no el cliente
  insert into public.chore_completions (chore_id, member_id, points, household_id)
  values (v_chore, v_kid, 999, v_hid);
  assert (select points from public.chore_completions where chore_id = v_chore) = 15, 'los puntos salen de la tarea';
  begin
    insert into public.chore_completions (chore_id, member_id) values (v_chore, v_kid);
    assert false, 'no se puede marcar dos veces el mismo día';
  exception when unique_violation then null;
  end;

  insert into public.rewards (household_id, title, cost) values (v_hid, 'Elegir peli', 10) returning id into v_reward;
  perform public.redeem_reward(v_reward, v_kid);
  assert (select earned - spent from public.family_points where member_id = v_kid) = 5, 'quedan 5 puntos';
  begin
    perform public.redeem_reward(v_reward, v_kid);
    assert false, 'sin puntos suficientes no se canjea';
  exception when raise_exception then null;
  end;
  perform set_config('test.chore', v_chore::text, true);
  perform set_config('test.kid', v_kid::text, true);
end $$;

-- Carla (otro hogar) no ve ni toca nada de la familia de Ana
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000c'); end $$;
do $$
declare v_carla_hid uuid; v_ok boolean := false;
begin
  assert (select count(*) from public.family_members) = 1, 'Carla solo se ve a sí misma';
  assert (select count(*) from public.chores) = 0, 'Carla no ve tareas ajenas';
  assert (select count(*) from public.chore_completions) = 0, 'Carla no ve tareas hechas ajenas';
  assert (select count(*) from public.family_points where member_id = current_setting('test.kid')::uuid) = 0,
         'Carla no ve puntos ajenos';
  begin
    insert into public.chore_completions (chore_id, member_id)
    values (current_setting('test.chore')::uuid, current_setting('test.kid')::uuid);
  exception when insufficient_privilege then v_ok := true;
  end;
  assert v_ok, 'Carla no puede marcar tareas de otro hogar';
  begin
    insert into public.family_members (household_id, name) values (current_setting('test.ana_hid')::uuid, 'Intrusa');
    assert false, 'Carla no puede añadir personas a otro hogar';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Bruno deja el hogar de Ana: su persona queda archivada con sus puntos
reset role;
delete from public.household_members
 where household_id = current_setting('test.ana_hid')::uuid and user_id = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  assert (select archived from public.family_members where household_id = current_setting('test.ana_hid')::uuid
           and user_id = '00000000-0000-0000-0000-00000000000b'), 'Bruno queda archivado';
end $$;


-- 14. Plan de comidas y calendario --------------------------------------
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000a'); end $$;
do $$
declare v_hid uuid := current_setting('test.ana_hid')::uuid; v_list uuid; v_n int; v_e public.events;
begin
  insert into public.lists (household_id, name) values (v_hid, 'Semana') returning id into v_list;
  insert into public.meal_plan (household_id, day, slot, recipe_id, title, servings) values
    (v_hid, date '2027-01-04', 'cena', current_setting('test.recipe')::uuid, 'Espaguetis con tomate', 2),
    (v_hid, date '2027-01-05', 'comida', null, 'Sobras', null),
    (v_hid, date '2027-01-20', 'cena', current_setting('test.recipe')::uuid, 'Espaguetis con tomate', 2);
  v_n := public.add_meal_plan_to_list(v_list, date '2027-01-04', date '2027-01-10');
  assert v_n = 1, format('solo una receta en esa semana, no %s', v_n);
  assert (select count(*) from public.list_items where list_id = v_list) > 0, 'la receta llega a la lista';
  assert (select added_to_list from public.meal_plan where day = date '2027-01-04'), 'queda marcada como añadida';

  -- Repeticiones
  insert into public.events (household_id, title, start_date, start_time, repeat_kind, repeat_until)
  values (v_hid, 'Piano', date '2027-01-05', time '17:30', 'weekly', date '2027-01-31') returning * into v_e;
  assert (select count(*) from public.event_dates(v_e, date '2027-01-01', date '2027-02-28')) = 4, 'piano: 4 martes de enero';
  insert into public.events (household_id, title, start_date, repeat_kind)
  values (v_hid, 'Cumple de Ane', date '2020-03-14', 'yearly') returning * into v_e;
  assert (select array_agg(d) from public.event_dates(v_e, date '2027-01-01', date '2027-12-31') d) = array[date '2027-03-14'],
         'cumpleaños una vez al año';
end $$;

-- Carla no ve el plan ni el calendario de Ana
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000c'); end $$;
do $$ begin
  assert (select count(*) from public.meal_plan) = 0, 'Carla no ve el plan de Ana';
  assert (select count(*) from public.events) = 0, 'Carla no ve el calendario de Ana';
end $$;

-- Recordatorio: un evento dentro de 30 minutos con aviso 30 minutos antes
reset role;
do $$
declare v_q int := (select count(*) from net.http_request_queue); v_id uuid; v_local timestamp := now() at time zone 'Europe/Madrid' + interval '30 minutes';
begin
  insert into public.events (household_id, title, start_date, start_time, remind_minutes)
  values (current_setting('test.ana_hid')::uuid, 'Dentista', v_local::date, v_local::time, 30) returning id into v_id;
  assert private.send_event_reminders() = 1, 'se manda el recordatorio';
  assert private.send_event_reminders() = 0, 'y solo una vez';
  assert (select count(*) from net.http_request_queue where convert_from(body, 'utf8')::jsonb->>'tag' = 'recordatorio-' || v_id) = 1, 'un recordatorio en la cola';
  assert (select convert_from(body, 'utf8')::jsonb->'user_ids' from net.http_request_queue where convert_from(body, 'utf8')::jsonb->>'tag' = 'recordatorio-' || v_id)
         = '["00000000-0000-0000-0000-00000000000a"]'::jsonb, 'el recordatorio va a Ana';
end $$;


-- 15. Tipos de tarea y de evento, jornada L-V y avisos -------------------
reset role;
do $$
declare v_hid uuid := current_setting('test.ana_hid')::uuid; v_e public.events; v_q int; v_chore uuid; v_kid uuid := current_setting('test.kid')::uuid;
begin
  assert (select count(*) from public.chore_types where household_id = v_hid) = 6, 'tipos de tarea por defecto';
  assert (select count(*) from public.event_types where household_id = v_hid) = 7, 'tipos de evento por defecto';

  insert into public.events (household_id, title, start_date, start_time, repeat_kind, weekdays)
  values (v_hid, 'Trabajo', date '2027-01-04', '09:00', 'weekly', '{1,2,3,4,5}') returning * into v_e;
  assert (select count(*) from public.event_dates(v_e, date '2027-01-04', date '2027-01-17')) = 10, 'jornada: 10 días laborables en 2 semanas';

  -- Avisos: Bruno vuelve al hogar; si Ana pone una comida, a él le llega (las tareas ya no avisan)
  insert into public.household_members (household_id, user_id) values (v_hid, '00000000-0000-0000-0000-00000000000b');
  perform pg_temp.login('00000000-0000-0000-0000-00000000000a');
  v_q := (select count(*) from net.http_request_queue);
  insert into public.chores (household_id, title) values (v_hid, 'Regar') returning id into v_chore;
  insert into public.chore_completions (chore_id, member_id) values (v_chore, v_kid);
  insert into public.meal_plan (household_id, day, title) values (v_hid, (now() at time zone 'Europe/Madrid')::date + 1, 'Paella');
  reset role;
  assert (select count(*) from net.http_request_queue where id > 0) - v_q = 1,
         format('las tareas ya no avisan, la comida sí: 1 aviso, no %s', (select count(*) from net.http_request_queue) - v_q);
  -- Resumen de tareas pendientes: una vez al día
  insert into public.chores (household_id, title, start_date) values (v_hid, 'Sacar la basura', (now() at time zone 'Europe/Madrid')::date);
  delete from private.chore_digest_sent;
  assert private.send_chore_digest(true) >= 1, 'resumen de tareas';
  assert private.send_chore_digest(true) = 0, 'el resumen sale una sola vez al día';
end $$;


-- 16. Widgets: token por dispositivo --------------------------------------
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000a'); end $$;
do $$ begin perform set_config('test.wtok', public.create_widget_token('Pixel de prueba'), true); end $$;
reset role;
set role anon;
do $$
declare v_tok text := current_setting('test.wtok'); v jsonb; v_item uuid; v_chore uuid;
begin
  perform public.widget_add_item(v_tok, 'Yogures');
  v := public.widget_data(v_tok);
  assert v->'list'->'items' @> '[{"name":"Yogures"}]', 'el widget añade a la lista';
  assert jsonb_array_length(v->'chores') > 0, 'el widget ve las tareas de hoy';
  v_chore := (v->'chores'->0->>'id')::uuid;
  assert public.widget_toggle_chore(v_tok, v_chore) = not (v->'chores'->0->>'done')::boolean, 'el widget marca y desmarca';
  v_item := (select (x->>'id')::uuid from jsonb_array_elements(v->'list'->'items') x where x->>'name' = 'Yogures');
  perform public.widget_check_item(v_tok, v_item);
  assert not (public.widget_data(v_tok)->'list'->'items' @> '[{"name":"Yogures"}]'), 'comprado desde el widget';
  begin
    perform public.widget_data('token-falso');
    assert false, 'un token falso no sirve';
  exception when sqlstate '28000' then null;
  end;
end $$;
reset role;
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000a'); end $$;
do $$ begin assert public.revoke_widget_tokens() = 1, 'desvincular'; end $$;
reset role;
set role anon;
do $$ begin
  perform public.widget_data(current_setting('test.wtok'));
  assert false, 'tras desvincular el token ya no vale';
exception when sqlstate '28000' then null;
end $$;
reset role;


-- 17. Widget de calendario ------------------------------------------------
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000a'); end $$;
do $$ begin perform set_config('test.wtok2', public.create_widget_token('Calendario'), true); end $$;
reset role;
set role anon;
do $$
declare v_tok text := current_setting('test.wtok2'); v jsonb;
begin
  perform public.widget_add_event(v_tok, 'Reunión del cole', date '2027-01-13', '18:30');
  perform public.widget_add_event(v_tok, 'Día sin cole', date '2027-01-14', '');
  v := public.widget_calendar(v_tok, date '2027-01-01', date '2027-01-31');
  assert v->'events' @> '[{"title":"Reunión del cole","day":"2027-01-13","time":"18:30"}]', 'evento con hora desde el widget';
  assert v->'events' @> '[{"title":"Día sin cole","day":"2027-01-14"}]', 'evento de todo el día desde el widget';
  -- El piano de la sección 14 (martes de enero) sale en sus 4 martes
  assert (select count(*) from jsonb_array_elements(v->'events') x where x->>'title' = 'Piano') = 4, 'repeticiones en el mes';
  -- La jornada L-V de la sección 15 empieza el 4 de enero: 20 días laborables en enero
  assert (select count(*) from jsonb_array_elements(v->'events') x where x->>'title' = 'Trabajo') = 20, 'jornada L-V en el mes';
  begin
    perform public.widget_calendar(v_tok, date '2027-01-01', date '2027-06-01');
    assert false, 'rango demasiado largo';
  exception when raise_exception then null;
  end;
end $$;
reset role;

-- 18. El nombre puesto en «Familia» es el de la cuenta ---------------------
reset role;
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-00000000000a'); end $$;
do $$
begin
  update public.family_members set name = 'Ana María' where user_id = auth.uid() and household_id = current_setting('test.ana_hid')::uuid;
  assert (select display_name from public.profiles where id = auth.uid()) = 'Ana María', 'el perfil toma el nombre de la ficha';
end $$;

reset role;
\echo 'OK: todas las pruebas de base de datos han pasado'
rollback;
