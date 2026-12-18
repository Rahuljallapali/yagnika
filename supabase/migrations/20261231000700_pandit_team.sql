-- =====================================================================================
-- Poojas performed by several Pandits
--
-- The admin sets how many Pandits a pooja needs (1 = a single Pandit). One lead Pandit accepts
-- the booking and brings the others; matching, acceptance and payments are unchanged (the
-- Dakshina is for the whole team). Each booking keeps the number its pooja had when booked.
-- =====================================================================================

alter table public.poojas
  add column pandits_needed smallint not null default 1 check (pandits_needed between 1 and 21);
alter table public.bookings
  add column pandits_needed smallint not null default 1 check (pandits_needed between 1 and 21);

create or replace function public.bookings_set_team()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.pandits_needed := coalesce((select pandits_needed from public.poojas where id = new.pooja_id), 1);
  return new;
end $$;
create trigger bookings_set_team before insert on public.bookings
  for each row execute function public.bookings_set_team();
