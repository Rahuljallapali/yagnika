-- =====================================================================================
-- Payment safety.
--
-- 1. A payment that arrives for something already paid (paid twice) or already cancelled is
--    recorded as `surplus`: it does not count towards the booking / order / joining fee, and the
--    Razorpay ones are refunded automatically (razorpay-webhook / verify-payment call
--    begin_surplus_refund() and then Razorpay).
-- 2. finalize_payment() locks the booking / order / Pandit row first, so two payments landing at
--    the same moment cannot both count.
-- 3. A payment that was already refunded is never counted again when Razorpay re-sends an old
--    "captured" event (it used to be, because only CAPTURED returned early).
-- 4. An admin can no longer confirm a UPI payment for something already paid or cancelled
--    (ALREADY_PAID): reject it and return the money instead.
-- =====================================================================================

alter table public.payments add column surplus boolean not null default false;
comment on column public.payments.surplus is
  'Captured for something already paid or cancelled: not counted, refunded automatically (Razorpay) or by hand (UPI).';

create or replace function public.finalize_payment(
  p_payment_id           uuid,
  p_razorpay_payment_id  text,
  p_amount_paise         integer,
  p_raw                  jsonb
) returns public.payments language plpgsql security definer set search_path = public as $$
declare
  v_p public.payments; v_rupees integer; v_surplus boolean := false;
  v_b public.bookings; v_o public.samagri_orders; v_fee_paid boolean;
begin
  select * into v_p from public.payments where id = p_payment_id for update;
  if v_p.id is null then raise exception 'PAYMENT_NOT_FOUND'; end if;
  if v_p.status in ('CAPTURED', 'REFUNDED') then return v_p; end if;   -- idempotent (also after a refund)
  if p_amount_paise < v_p.amount_paise then raise exception 'AMOUNT_MISMATCH'; end if;
  v_rupees := v_p.amount_paise / 100;

  -- Lock what the payment is for, then decide whether it still counts.
  if v_p.purpose = 'PRIEST_ONBOARDING' then
    select is_verified_paid into v_fee_paid from public.priests where id = v_p.user_id for update;
    v_surplus := v_fee_paid is null or v_fee_paid;
  elsif v_p.purpose in ('BOOKING_ADVANCE', 'BOOKING_BALANCE', 'DAKSHINA_TIP') then
    select * into v_b from public.bookings where id = v_p.booking_id for update;
    v_surplus := v_b.id is null
      or (v_p.purpose <> 'DAKSHINA_TIP' and v_b.status = 'CANCELLED')
      or (v_p.purpose = 'BOOKING_ADVANCE' and v_b.payment_status <> 'UNPAID')
      or (v_p.purpose = 'BOOKING_BALANCE' and v_b.amount_paid >= v_b.total_amount);
  elsif v_p.purpose = 'SAMAGRI_ORDER' then
    select * into v_o from public.samagri_orders where id = v_p.samagri_order_id for update;
    v_surplus := v_o.id is null or v_o.status = 'CANCELLED' or v_o.payment_status = 'PAID';
  end if;

  update public.payments
     set status = 'CAPTURED', razorpay_payment_id = coalesce(p_razorpay_payment_id, razorpay_payment_id),
         captured_at = now(), raw_event = p_raw, surplus = v_surplus
   where id = p_payment_id returning * into v_p;
  if v_surplus then return v_p; end if;

  if v_p.purpose = 'PRIEST_ONBOARDING' then
    update public.priests set is_verified_paid = true, paid_at = now() where id = v_p.user_id;
  elsif v_p.purpose in ('BOOKING_ADVANCE', 'BOOKING_BALANCE') then
    update public.bookings
       set amount_paid = least(total_amount, amount_paid + v_rupees),
           payment_status = case when amount_paid + v_rupees >= total_amount then 'PAID'::public.booking_payment_status
                                 else 'ADVANCE_PAID'::public.booking_payment_status end,
           -- the 30-minute direct-request window starts once the lead actually becomes visible
           requested_at = case when status = 'PENDING' and requested_priest_id is not null then now() else requested_at end
     where id = v_p.booking_id;
  elsif v_p.purpose = 'DAKSHINA_TIP' then
    update public.bookings set tip_amount = tip_amount + v_rupees where id = v_p.booking_id;
  elsif v_p.purpose = 'SAMAGRI_ORDER' then
    update public.samagri_orders
       set payment_status = 'PAID', paid_at = now(),
           status = case when status = 'PENDING_PAYMENT' then 'PLACED'::public.samagri_order_status else status end
     where id = v_p.samagri_order_id;
  end if;
  return v_p;
end $$;
revoke execute on function public.finalize_payment(uuid, text, integer, jsonb) from public, anon, authenticated;
grant execute on function public.finalize_payment(uuid, text, integer, jsonb) to service_role;

-- Reserves the automatic refund of a surplus Razorpay payment; returns the refunds row id, or null
-- when there is nothing to refund (not surplus, not Razorpay, or already being refunded).
create or replace function public.begin_surplus_refund(p_payment_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_p public.payments; v_ref uuid;
begin
  select * into v_p from public.payments where id = p_payment_id for update;
  if v_p.id is null or not v_p.surplus or v_p.status <> 'CAPTURED' or v_p.method <> 'RAZORPAY'
     or v_p.razorpay_payment_id is null or v_p.refunded_paise > 0 then
    return null;
  end if;
  insert into public.refunds (kind, user_id, booking_id, samagri_order_id, payment_id, amount, status, reason)
  values (case v_p.purpose when 'SAMAGRI_ORDER' then 'ORDER'::public.refund_kind
                           when 'PRIEST_ONBOARDING' then 'ONBOARDING'::public.refund_kind
                           else 'BOOKING'::public.refund_kind end,
          v_p.user_id, v_p.booking_id, v_p.samagri_order_id, v_p.id, v_p.amount_paise / 100, 'PENDING',
          'Paid twice, or after cancelling: refunded automatically')
  returning id into v_ref;
  update public.payments set refunded_paise = amount_paise where id = v_p.id;
  return v_ref;
end $$;
revoke execute on function public.begin_surplus_refund(uuid) from public, anon, authenticated;
grant execute on function public.begin_surplus_refund(uuid) to service_role;

-- As before, but refunding a surplus joining-fee payment never takes back the Pandit's "fee paid"
-- (that rests on the other payment, or on an admin waiver).
create or replace function public.complete_refund(p_refund_id uuid, p_razorpay_refund_id text, p_processed boolean, p_raw jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_r public.refunds;
begin
  update public.refunds
     set razorpay_refund_id = coalesce(p_razorpay_refund_id, razorpay_refund_id),
         status = case when p_processed then 'PROCESSED'::public.refund_status else status end,
         processed_at = case when p_processed then coalesce(processed_at, now()) else processed_at end,
         raw = coalesce(p_raw, raw), error = null
   where id = p_refund_id and status in ('PENDING', 'PROCESSED')
  returning * into v_r;
  if v_r.id is null then return; end if;

  update public.payments set status = 'REFUNDED' where id = v_r.payment_id and refunded_paise >= amount_paise;

  if v_r.booking_id is not null and public.booking_refund_due(v_r.booking_id) = 0 then
    update public.bookings set refunded_at = coalesce(refunded_at, now()) where id = v_r.booking_id and status = 'CANCELLED';
  end if;
  if v_r.samagri_order_id is not null and public.order_refund_due(v_r.samagri_order_id) = 0 then
    update public.samagri_orders set refunded_at = coalesce(refunded_at, now()) where id = v_r.samagri_order_id and status = 'CANCELLED';
  end if;
  if v_r.kind = 'ONBOARDING' and public.refundable_online('ONBOARDING', v_r.user_id) = 0
     and not coalesce((select surplus from public.payments where id = v_r.payment_id), false) then
    update public.priests set is_verified_paid = false, paid_at = null where id = v_r.user_id;
  end if;
end $$;
revoke execute on function public.complete_refund(uuid, text, boolean, jsonb) from public, anon, authenticated;
grant execute on function public.complete_refund(uuid, text, boolean, jsonb) to service_role;

-- UPI: confirming a payment for something already paid / cancelled is refused (reject it instead).
create or replace function public.admin_verify_upi_payment(p_payment_id uuid, p_approve boolean, p_note text default null)
returns public.payments language plpgsql security definer set search_path = public as $$
declare v_p public.payments; v_note text := nullif(left(trim(coalesce(p_note, '')), 300), '');
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_p from public.payments where id = p_payment_id for update;
  if v_p.id is null then raise exception 'PAYMENT_NOT_FOUND'; end if;
  if v_p.method <> 'UPI_MANUAL' or v_p.status <> 'CREATED' then raise exception 'INVALID_STATUS'; end if;
  if not p_approve and v_note is null then raise exception 'INVALID_REQUEST'; end if;   -- say why it was rejected

  update public.payments set verified_by = auth.uid(), verified_at = now(), review_note = v_note where id = p_payment_id;
  if p_approve then
    v_p := public.finalize_payment(p_payment_id, null, v_p.amount_paise,
      jsonb_build_object('source', 'upi_manual', 'utr', v_p.utr, 'verified_by', auth.uid(), 'note', v_note));
    if v_p.surplus then raise exception 'ALREADY_PAID'; end if;   -- rolls the confirmation back
  else
    perform public.fail_payment(p_payment_id, jsonb_build_object('source', 'upi_manual', 'utr', v_p.utr, 'rejected_by', auth.uid(), 'reason', v_note));
  end if;
  select * into v_p from public.payments where id = p_payment_id;

  perform public.log_admin_action(case when p_approve then 'payment.upi_confirm' else 'payment.upi_reject' end, 'payment', p_payment_id::text,
    jsonb_build_object('utr', v_p.utr, 'amount', v_p.amount_paise / 100, 'purpose', v_p.purpose, 'note', v_note));
  return v_p;
end $$;
revoke execute on function public.admin_verify_upi_payment(uuid, boolean, text) from anon;
