-- =====================================================================================
-- "Booking confirmed" once the advance is paid (or at once when nothing is due online).
-- Sent by email (with the push runner); the devotee is already looking at the app.
-- =====================================================================================

create or replace function public.bookings_notify_paid()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status <> 'CANCELLED' and new.payment_status <> 'UNPAID'
     and (tg_op = 'INSERT' or old.payment_status = 'UNPAID') then
    perform public.queue_notification('BOOKING_CONFIRMED', new.id, new.user_id);
  end if;
  return null;
end $$;
create trigger bookings_notify_paid after insert or update of payment_status on public.bookings
  for each row execute function public.bookings_notify_paid();
