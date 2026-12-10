-- =====================================================================================
-- A Devotee can switch their own account to Pandit ("Become a Pandit" on Profile, web + app).
--
--  * One-way: USER → PRIEST only. A Pandit account cannot switch back (its priests row, payouts,
--    reviews and jobs stay tied to it), and admins are never switched (admin_set_user_role).
--  * Only when nothing is still in progress as a devotee: no booking that is pending / accepted /
--    on the way / in progress, and no samagri order that is unpaid / placed / packed / out for
--    delivery. The devotee cancels or finishes those first (OPEN_BOOKINGS / OPEN_ORDERS).
--  * Past bookings and orders stay in the database (receipts, refunds, admin reports); the app
--    simply shows the Pandit screens from now on. The Pandit then completes onboarding + KYC as usual.
-- =====================================================================================

create or replace function public.become_priest()
returns public.profiles language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_p   public.profiles;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_p from public.profiles where id = v_uid for update;
  if v_p.id is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if v_p.role = 'PRIEST' then return v_p; end if;               -- already switched (double tap)
  if v_p.role is distinct from 'USER' then raise exception 'INVALID_ROLE'; end if;
  if v_p.is_blocked then raise exception 'ACCOUNT_BLOCKED'; end if;

  if exists (select 1 from public.bookings
             where user_id = v_uid and status in ('PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS')) then
    raise exception 'OPEN_BOOKINGS';
  end if;
  if exists (select 1 from public.samagri_orders
             where user_id = v_uid and status in ('PENDING_PAYMENT', 'PLACED', 'PACKED', 'OUT_FOR_DELIVERY')) then
    raise exception 'OPEN_ORDERS';
  end if;

  update public.profiles set role = 'PRIEST' where id = v_uid returning * into v_p;
  return v_p;
end $$;

comment on function public.become_priest() is 'Devotee → Pandit (one-way), only with no open bookings / samagri orders.';

-- Signed-in users only (functions are executable by PUBLIC by default, so revoking from anon alone is not enough)
revoke execute on function public.become_priest() from public, anon;
grant execute on function public.become_priest() to authenticated;
