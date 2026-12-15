-- Fix: signed-out visitors could not read the pooja catalogue.
-- 20261212000100 made poojas_read (granted to anon AND authenticated) look into public.bookings so
-- people can still see deactivated poojas on their own bookings. anon has no SELECT grant on
-- bookings, and Postgres checks privileges for every table a policy references, so EVERY anonymous
-- read of poojas failed with "permission denied for table bookings" (home page error boundary for
-- logged-out visitors). Split the policy: anon sees active poojas only; signed-in users keep the
-- own-bookings exception.

drop policy if exists poojas_read on public.poojas;

create policy poojas_read_anon on public.poojas for select to anon
  using (is_active);

create policy poojas_read on public.poojas for select to authenticated
  using (
    is_active
    or public.is_admin()
    or exists (
      select 1 from public.bookings b
      where b.pooja_id = poojas.id and (b.user_id = auth.uid() or b.priest_id = auth.uid())
    )
  );
