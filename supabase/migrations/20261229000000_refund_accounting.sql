-- =====================================================================================
-- Refund accounting fixes (found reviewing the payment-safety change).
--
-- 1. Automatic refunds of duplicate ("surplus") payments are kept apart from the refund a cancelled
--    booking / order is owed. Before, a devotee who paid the advance twice and then cancelled got only
--    the duplicate back: the refund due counted the duplicate's refund against the real advance.
-- 2. Admin refunds never draw from a duplicate payment (it has its own automatic refund).
-- 3. A refund marked FAILED after an unclear error, that Razorpay did in fact make, is brought back
--    when Razorpay reports it (refund.processed): the amount is reserved again, so it cannot be
--    refunded a second time.
-- 4. A refund that fails clears the booking's / order's "refunded" mark again, and gives back the
--    Pandit's "fee paid" when a joining-fee refund fails.
-- 5. A booking payment that would take the amount paid above the booking total (the total was
--    lowered after the payment was started) is not counted and is refunded in full, instead of the
--    excess being kept silently. The devotee pays again at the new amount.
-- =====================================================================================

-- Is this refund the automatic refund of a duplicate payment?
create or replace function public.refund_is_surplus(p_payment_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select surplus from public.payments where id = p_payment_id), false);
$$;
revoke execute on function public.refund_is_surplus(uuid) from public, anon, authenticated;

create or replace function public.booking_refund_due(p_booking_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  select case when b.status = 'CANCELLED'
              then greatest(0, b.amount_paid - b.cancellation_fee
                               - coalesce((select sum(r.amount) from public.refunds r
                                           where r.booking_id = b.id and r.status <> 'FAILED'
                                             and not public.refund_is_surplus(r.payment_id)), 0))::integer
              else 0 end
  from public.bookings b where b.id = p_booking_id;
$$;

create or replace function public.order_refund_due(p_order_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  select case when o.status = 'CANCELLED' and o.payment_status = 'PAID' and o.fulfilment = 'DELIVERY'
              then greatest(0, o.total_amount
                               - coalesce((select sum(r.amount) from public.refunds r
                                           where r.samagri_order_id = o.id and r.status <> 'FAILED'
                                             and not public.refund_is_surplus(r.payment_id)), 0))::integer
              else 0 end
  from public.samagri_orders o where o.id = p_order_id;
$$;

create or replace function public.refundable_online(p_kind public.refund_kind, p_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(p.amount_paise - p.refunded_paise), 0)::integer / 100
  from public.payments p
  where p.method = 'RAZORPAY' and p.status in ('CAPTURED', 'REFUNDED') and p.razorpay_payment_id is not null
    and not p.surplus
    and case p_kind
          when 'BOOKING' then p.booking_id = p_id and p.purpose in ('BOOKING_ADVANCE', 'BOOKING_BALANCE')
          when 'ORDER' then p.samagri_order_id = p_id and p.purpose = 'SAMAGRI_ORDER'
          else p.user_id = p_id and p.purpose = 'PRIEST_ONBOARDING'
        end;
$$;

create or replace function public.prepare_refund(
  p_kind public.refund_kind, p_id uuid, p_amount integer, p_reason text, p_admin uuid
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid; v_due integer; v_amount integer; v_left integer; v_take integer;
  v_items jsonb := '[]'::jsonb; v_pay record; v_ref uuid;
  v_booking uuid; v_order uuid;
begin
  if not exists (select 1 from public.profiles where id = p_admin and role = 'ADMIN') then raise exception 'FORBIDDEN'; end if;

  if p_kind = 'BOOKING' then
    select user_id into v_user from public.bookings where id = p_id for update;
    if v_user is null then raise exception 'BOOKING_NOT_FOUND'; end if;
    v_due := public.booking_refund_due(p_id);
    v_booking := p_id;
  elsif p_kind = 'ORDER' then
    select user_id into v_user from public.samagri_orders where id = p_id for update;
    if v_user is null then raise exception 'ORDER_NOT_FOUND'; end if;
    v_order := p_id;
    if (select status from public.samagri_orders where id = p_id) = 'CANCELLED' then
      v_due := public.order_refund_due(p_id);
    else
      -- damaged / wrong / missing items on a paid order: up to what's left of the payment
      if p_amount is null then raise exception 'INVALID_REFUND'; end if;
      v_due := public.refundable_online('ORDER', p_id);
    end if;
  else
    select id into v_user from public.priests where id = p_id and verification_status in ('PENDING', 'REJECTED') for update;
    if v_user is null then raise exception 'INVALID_STATUS'; end if;
    v_due := public.refundable_online('ONBOARDING', p_id);
  end if;

  v_amount := coalesce(p_amount, v_due);
  if v_amount is null or v_amount <= 0 or v_amount > v_due then raise exception 'INVALID_REFUND'; end if;
  if v_amount > public.refundable_online(p_kind, p_id) then raise exception 'REFUND_NOT_ONLINE'; end if;

  v_left := v_amount;
  for v_pay in
    select p.id, p.razorpay_payment_id, (p.amount_paise - p.refunded_paise) / 100 as avail
    from public.payments p
    where p.method = 'RAZORPAY' and p.status in ('CAPTURED', 'REFUNDED') and p.razorpay_payment_id is not null
      and not p.surplus
      and p.amount_paise > p.refunded_paise
      and case p_kind
            when 'BOOKING' then p.booking_id = p_id and p.purpose in ('BOOKING_ADVANCE', 'BOOKING_BALANCE')
            when 'ORDER' then p.samagri_order_id = p_id and p.purpose = 'SAMAGRI_ORDER'
            else p.user_id = p_id and p.purpose = 'PRIEST_ONBOARDING'
          end
    order by p.captured_at desc nulls last
    for update
  loop
    exit when v_left <= 0;
    v_take := least(v_left, v_pay.avail);
    continue when v_take <= 0;
    insert into public.refunds (kind, user_id, booking_id, samagri_order_id, payment_id, amount, status, reason, created_by)
    values (p_kind, v_user, v_booking, v_order, v_pay.id, v_take, 'PENDING',
            nullif(left(trim(coalesce(p_reason, '')), 300), ''), p_admin)
    returning id into v_ref;
    update public.payments set refunded_paise = refunded_paise + v_take * 100 where id = v_pay.id;
    v_items := v_items || jsonb_build_object('refund_id', v_ref, 'razorpay_payment_id', v_pay.razorpay_payment_id, 'amount_paise', v_take * 100);
    v_left := v_left - v_take;
  end loop;
  if v_left > 0 then raise exception 'REFUND_NOT_ONLINE'; end if;

  insert into public.admin_audit_log (admin_id, action, entity, entity_id, details)
  values (p_admin, 'refund.start', lower(p_kind::text), p_id::text, jsonb_build_object('amount', v_amount, 'reason', p_reason));

  return jsonb_build_object('items', v_items, 'amount', v_amount);
end $$;

-- After Razorpay accepted a refund ('pending' / 'processed'), or from the refund.processed webhook.
create or replace function public.complete_refund(p_refund_id uuid, p_razorpay_refund_id text, p_processed boolean, p_raw jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_r public.refunds; v_was public.refund_status; v_surplus boolean;
begin
  select * into v_r from public.refunds where id = p_refund_id for update;
  if v_r.id is null or v_r.status = 'MANUAL' then return; end if;
  v_was := v_r.status;
  -- FAILED is undone only on Razorpay's word that the refund exists (it has a refund id).
  if v_was = 'FAILED' and p_razorpay_refund_id is null then return; end if;

  update public.refunds
     set razorpay_refund_id = coalesce(p_razorpay_refund_id, razorpay_refund_id),
         status = case when p_processed then 'PROCESSED'::public.refund_status
                       when v_was = 'FAILED' then 'PENDING'::public.refund_status
                       else status end,
         processed_at = case when p_processed then coalesce(processed_at, now()) else processed_at end,
         raw = coalesce(p_raw, raw), error = null
   where id = p_refund_id
  returning * into v_r;

  if v_was = 'FAILED' then   -- the amount had been released: reserve it again
    update public.payments set refunded_paise = least(amount_paise, refunded_paise + v_r.amount * 100) where id = v_r.payment_id;
  end if;
  update public.payments set status = 'REFUNDED' where id = v_r.payment_id and refunded_paise >= amount_paise;

  v_surplus := public.refund_is_surplus(v_r.payment_id);
  if v_surplus then return; end if;   -- a duplicate payment's refund changes nothing else

  if v_r.booking_id is not null and public.booking_refund_due(v_r.booking_id) = 0 then
    update public.bookings set refunded_at = coalesce(refunded_at, now()) where id = v_r.booking_id and status = 'CANCELLED';
  end if;
  if v_r.samagri_order_id is not null and public.order_refund_due(v_r.samagri_order_id) = 0 then
    update public.samagri_orders set refunded_at = coalesce(refunded_at, now()) where id = v_r.samagri_order_id and status = 'CANCELLED';
  end if;
  if v_r.kind = 'ONBOARDING' and public.refundable_online('ONBOARDING', v_r.user_id) = 0 then
    update public.priests set is_verified_paid = false, paid_at = null where id = v_r.user_id;
  end if;
end $$;

create or replace function public.fail_refund(p_refund_id uuid, p_error text, p_raw jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_r public.refunds;
begin
  update public.refunds set status = 'FAILED', error = left(coalesce(p_error, 'Refund failed'), 500), raw = coalesce(p_raw, raw)
   where id = p_refund_id and status = 'PENDING' returning * into v_r;
  if v_r.id is null then return; end if;
  update public.payments set refunded_paise = greatest(0, refunded_paise - v_r.amount * 100),
                             status = case when status = 'REFUNDED' then 'CAPTURED'::public.payment_status else status end
   where id = v_r.payment_id;

  if public.refund_is_surplus(v_r.payment_id) then return; end if;
  -- The money is owed again: no longer "refunded".
  if v_r.booking_id is not null and public.booking_refund_due(v_r.booking_id) > 0 then
    update public.bookings set refunded_at = null where id = v_r.booking_id;
  end if;
  if v_r.samagri_order_id is not null and public.order_refund_due(v_r.samagri_order_id) > 0 then
    update public.samagri_orders set refunded_at = null where id = v_r.samagri_order_id;
  end if;
  if v_r.kind = 'ONBOARDING' and public.refundable_online('ONBOARDING', v_r.user_id) > 0 then
    update public.priests set is_verified_paid = true, paid_at = coalesce(paid_at, now())
     where id = v_r.user_id and not is_verified_paid;
  end if;
end $$;

-- Admin refund position: duplicate payments' automatic refunds are not part of it.
create or replace function public.admin_refund_status(p_kind public.refund_kind, p_id uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  return json_build_object(
    'due', case p_kind when 'BOOKING' then public.booking_refund_due(p_id)
                       when 'ORDER' then public.order_refund_due(p_id)
                       else public.refundable_online('ONBOARDING', p_id) end,
    'online', public.refundable_online(p_kind, p_id),
    'refunded', coalesce((select sum(amount) from public.refunds r
                          where r.status <> 'FAILED' and not public.refund_is_surplus(r.payment_id)
                            and case p_kind when 'BOOKING' then r.booking_id = p_id
                                            when 'ORDER' then r.samagri_order_id = p_id
                                            else r.kind = 'ONBOARDING' and r.user_id = p_id end), 0),
    'pending', coalesce((select sum(amount) from public.refunds r
                         where r.status = 'PENDING' and not public.refund_is_surplus(r.payment_id)
                           and case p_kind when 'BOOKING' then r.booking_id = p_id
                                           when 'ORDER' then r.samagri_order_id = p_id
                                           else r.kind = 'ONBOARDING' and r.user_id = p_id end), 0));
end $$;

-- finalize_payment: as in 20261228000000_payment_safety, plus (5) above.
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
      or (v_p.purpose = 'BOOKING_BALANCE' and v_b.amount_paid >= v_b.total_amount)
      or (v_p.purpose <> 'DAKSHINA_TIP' and v_b.amount_paid + v_rupees > v_b.total_amount);
  elsif v_p.purpose = 'SAMAGRI_ORDER' then
    select * into v_o from public.samagri_orders where id = v_p.samagri_order_id for update;
    v_surplus := v_o.id is null or v_o.status = 'CANCELLED' or v_o.payment_status = 'PAID'
      or v_rupees <> v_o.total_amount;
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
       set amount_paid = amount_paid + v_rupees,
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

revoke execute on function public.booking_refund_due(uuid) from public, anon, authenticated;
revoke execute on function public.order_refund_due(uuid) from public, anon, authenticated;
revoke execute on function public.refundable_online(public.refund_kind, uuid) from public, anon, authenticated;
revoke execute on function public.prepare_refund(public.refund_kind, uuid, integer, text, uuid) from public, anon, authenticated;
revoke execute on function public.complete_refund(uuid, text, boolean, jsonb) from public, anon, authenticated;
revoke execute on function public.fail_refund(uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public.finalize_payment(uuid, text, integer, jsonb) from public, anon, authenticated;
revoke execute on function public.admin_refund_status(public.refund_kind, uuid) from anon;
grant execute on function public.prepare_refund(public.refund_kind, uuid, integer, text, uuid) to service_role;
grant execute on function public.complete_refund(uuid, text, boolean, jsonb) to service_role;
grant execute on function public.fail_refund(uuid, text, jsonb) to service_role;
grant execute on function public.finalize_payment(uuid, text, integer, jsonb) to service_role;
grant execute on function public.refund_is_surplus(uuid) to service_role;
