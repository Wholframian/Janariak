-- =====================================================================
-- Janariak · 0012 · Recetas de Horno y Airfryer
-- El método de una receta puede ser ahora cocina, thermomix, horno o airfryer.
-- =====================================================================
do $$
declare c text;
begin
  for c in
    select con.conname from pg_constraint con
    where con.conrelid = 'public.recipes'::regclass and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%method%'
  loop
    execute format('alter table public.recipes drop constraint %I', c);
  end loop;
end $$;

alter table public.recipes
  add constraint recipes_method_check check (method in ('cocina', 'thermomix', 'horno', 'airfryer'));
