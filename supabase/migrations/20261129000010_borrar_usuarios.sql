-- Permite borrar usuarios desde el panel de Supabase.
-- Antes fallaba con "Database error deleting user" porque hogares e
-- invitaciones apuntaban al usuario sin regla de borrado.

alter table public.households alter column created_by drop not null;
alter table public.households drop constraint households_created_by_fkey,
  add constraint households_created_by_fkey foreign key (created_by)
  references public.profiles(id) on delete set null;

alter table public.household_invites drop constraint household_invites_created_by_fkey,
  add constraint household_invites_created_by_fkey foreign key (created_by)
  references public.profiles(id) on delete cascade;
alter table public.household_invites drop constraint household_invites_used_by_fkey,
  add constraint household_invites_used_by_fkey foreign key (used_by)
  references public.profiles(id) on delete set null;

-- Al borrar a alguien, sus hogares sin ningún otro miembro se borran también
-- (con sus listas y despensa); los hogares compartidos siguen intactos.
create or replace function private.drop_empty_households()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.households h
  where not exists (select 1 from public.household_members m where m.household_id = h.id);
  return null;
end;
$$;

drop trigger if exists profiles_drop_empty_households on public.profiles;
create trigger profiles_drop_empty_households
  after delete on public.profiles
  for each statement execute function private.drop_empty_households();
