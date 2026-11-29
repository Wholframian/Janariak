-- =====================================================================
-- Janariak · 0004 · Añadir artículos a una lista fusionando duplicados
-- =====================================================================

-- Añade un artículo pendiente. Si el ingrediente ya está pendiente en la
-- lista, suma la cantidad (convirtiendo unidades si se puede) en vez de
-- duplicarlo. Los artículos libres (custom_name) se fusionan por nombre.
create or replace function public.add_list_item(
  p_list_id       uuid,
  p_ingredient_id uuid    default null,
  p_custom_name   text    default null,
  p_quantity      numeric default null,
  p_unit_code     text    default null,
  p_note          text    default null
) returns public.list_items
language plpgsql security invoker set search_path = '' as $$
declare
  v_item public.list_items;
  v_name text := nullif(trim(p_custom_name), '');
  v_conv numeric;
begin
  if p_ingredient_id is null and v_name is null then
    raise exception 'Indica un ingrediente o un nombre';
  end if;
  if not public.can_access_list(p_list_id) then
    raise exception 'Lista no encontrada';
  end if;

  if p_ingredient_id is not null then
    select * into v_item from public.list_items
     where list_id = p_list_id and ingredient_id = p_ingredient_id and not is_checked
     for update;
  else
    select * into v_item from public.list_items
     where list_id = p_list_id and ingredient_id is null and not is_checked
       and public.normalize_name(custom_name) = public.normalize_name(v_name)
     for update;
  end if;

  if not found then
    insert into public.list_items (list_id, ingredient_id, custom_name, quantity, unit_code, note)
    values (p_list_id, p_ingredient_id, case when p_ingredient_id is null then v_name end,
            p_quantity, p_unit_code, nullif(trim(p_note), ''))
    returning * into v_item;
    return v_item;
  end if;

  -- Ya estaba pendiente: fusionar
  if p_quantity is not null then
    v_conv := case when v_item.quantity is null then null
                   else public.convert_qty(p_quantity, p_unit_code, v_item.unit_code) end;
    update public.list_items set
      quantity  = case when v_item.quantity is null then p_quantity
                       when v_conv is not null then v_item.quantity + v_conv
                       else v_item.quantity end,
      unit_code = case when v_item.quantity is null then p_unit_code else v_item.unit_code end,
      note      = case when v_item.quantity is not null and v_conv is null
                       then concat_ws(' · ', v_item.note, '+ ' || p_quantity || coalesce(' ' || p_unit_code, ''))
                       else coalesce(v_item.note, nullif(trim(p_note), '')) end
     where id = v_item.id
    returning * into v_item;
  elsif p_note is not null and v_item.note is null then
    update public.list_items set note = nullif(trim(p_note), '') where id = v_item.id returning * into v_item;
  end if;
  return v_item;
end $$;
