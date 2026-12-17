-- La familia ya no usa el apartado de Tareas: se quita de la app.
-- Los datos (tareas, puntos, premios) se conservan; solo se deja de avisar.

-- Sin resumen diario de tareas pendientes
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and exists (select 1 from cron.job where jobname = 'familia-tareas-pendientes') then
    perform cron.unschedule('familia-tareas-pendientes');
  end if;
end $$;

-- Sin avisos de tarea hecha, asignada o premio canjeado
drop trigger if exists chore_completions_notify on public.chore_completions;
drop trigger if exists chores_notify_assigned on public.chores;
drop trigger if exists reward_redemptions_notify on public.reward_redemptions;
