-- Petición de Paul (17-12-2026): borrar la cuenta de Irati que se quedó sola con su propia casa,
-- sin compartir nada con la familia. Solo se borran las cuentas de Irati que NO comparten ningún
-- hogar con otra persona; la que está en el hogar de la familia no se toca.
-- Al borrar la cuenta se borran también sus hogares sin nadie más (migración 0010).
do $$
declare v_ids uuid[]; v_n int;
begin
  select array_agg(u.id) into v_ids
    from auth.users u
    left join public.profiles p on p.id = u.id
   where (split_part(lower(u.email), '@', 1) like 'irati%' or lower(trim(p.display_name)) like 'irati%')
     and not exists (
       select 1
         from public.household_members mine
         join public.household_members other on other.household_id = mine.household_id and other.user_id <> mine.user_id
        where mine.user_id = u.id);

  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n = 0 then
    raise notice 'No hay ninguna cuenta de Irati sin compartir: nada que borrar';
    return;
  end if;
  if v_n > 2 then
    raise notice 'Hay % cuentas que encajan: no se borra ninguna, por si acaso', v_n;
    return;
  end if;
  begin
    delete from auth.users where id = any (v_ids);
    raise notice 'Borradas % cuenta(s) de Irati sin compartir', v_n;
  exception when others then
    -- Que un fallo aquí no frene el resto de migraciones
    raise notice 'No se pudo borrar la cuenta de Irati: %', sqlerrm;
  end;
end $$;
