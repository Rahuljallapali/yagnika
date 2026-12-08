-- Devotees and Pandits can still read a pooja that was later deactivated when it appears on their
-- own bookings (history, receipts, job pages). Everyone else still sees active poojas only.
drop policy poojas_read on public.poojas;
create policy poojas_read on public.poojas for select to anon, authenticated
  using (
    is_active
    or public.is_admin()
    or exists (
      select 1 from public.bookings b
      where b.pooja_id = poojas.id and (b.user_id = auth.uid() or b.priest_id = auth.uid())
    )
  );
