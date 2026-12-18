-- =====================================================================================
-- Every refund waits for an admin (owner's rule, 2026-12-18): nothing is sent to Razorpay by a
-- webhook, a cron or the sweeper any more. Payments that were not counted (paid twice / after
-- cancelling) and bookings cancelled because no Pandit accepted show as refunds due; an admin
-- approves each one (admin-refund).
--
-- sweep_unaccepted_bookings() still cancels at the deadline and alerts the admins, but no longer
-- prepares refunds (step 4 of 20261230000000 is removed).
-- =====================================================================================

create or replace function public.sweep_unaccepted_bookings()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_admins uuid[];
  v_b record;
  v_key text;
  v_cancelled integer := 0;
  v_alerts integer := 0;
  v_stale jsonb;
begin
  if not public.claim_notify_run('sweeper', interval '2 minutes') then
    return jsonb_build_object('skipped', true);
  end if;
  select coalesce(array_agg(id), '{}') into v_admins from public.profiles where role = 'ADMIN' and not is_blocked;

  -- 1. Paid bookings no Pandit can take (nobody serves the address, or everyone declined).
  for v_b in
    select b.id from public.bookings b
    where b.status = 'PENDING' and b.priest_id is null and b.accept_by > now()
      and (b.payment_option = 'PAY_AFTER' or b.payment_status <> 'UNPAID')
      and not exists (select 1 from public.notification_log l where l.key = 'ADMIN_NO_PANDIT:' || b.id)
      and public.booking_pandit_count(b.id) = 0
  loop
    insert into public.notification_log (key) values ('ADMIN_NO_PANDIT:' || v_b.id) on conflict do nothing;
    if found then
      perform public.queue_notification('ADMIN_NO_PANDIT', v_b.id, a) from unnest(v_admins) a;
      v_alerts := v_alerts + 1;
    end if;
  end loop;

  -- 2. Paid bookings still waiting: an hour after booking (sooner for short-notice bookings,
  --    straight away when a Pandit dropped out). Once per deadline.
  for v_b in
    select b.id, b.accept_by from public.bookings b
    where b.status = 'PENDING' and b.priest_id is null and b.accept_by > now()
      and (b.payment_option = 'PAY_AFTER' or b.payment_status <> 'UNPAID')
      and now() >= least(b.created_at + interval '1 hour', b.accept_by - interval '30 minutes')
  loop
    v_key := 'ADMIN_WAITING:' || v_b.id || ':' || floor(extract(epoch from v_b.accept_by))::bigint;
    insert into public.notification_log (key) values (v_key) on conflict do nothing;
    if found then
      perform public.queue_notification('ADMIN_WAITING', v_b.id, a, jsonb_build_object('accept_by', v_b.accept_by)) from unnest(v_admins) a;
      v_alerts := v_alerts + 1;
    end if;
  end loop;

  -- 3. Deadline passed with no Pandit: cancel without a fee (the trigger tells the devotee).
  for v_b in
    select b.id, b.amount_paid from public.bookings b
    where b.status = 'PENDING' and b.priest_id is null and b.accept_by <= now()
      and (b.payment_option = 'PAY_AFTER' or b.payment_status <> 'UNPAID')
    order by b.accept_by
    for update skip locked
  loop
    update public.bookings
       set status = 'CANCELLED', cancelled_at = now(), cancelled_by = null, cancellation_fee = 0,
           cancel_reason = 'No Pandit accepted in time. Cancelled automatically; the full amount paid is due back to the devotee.',
           auto_cancelled = true
     where id = v_b.id and status = 'PENDING' and priest_id is null;
    if found then
      v_cancelled := v_cancelled + 1;
      insert into public.admin_audit_log (admin_id, action, entity, entity_id, details)
      values (null, 'booking.auto_cancel', 'booking', v_b.id::text, jsonb_build_object('amount_paid', v_b.amount_paid));
      perform public.queue_notification('ADMIN_AUTO_CANCELLED', v_b.id, a,
        jsonb_build_object('amount', v_b.amount_paid, 'online', public.refundable_online('BOOKING', v_b.id))) from unnest(v_admins) a;
    end if;
  end loop;

  -- 4. Refunds reserved but never sent (the sender stopped half-way): the edge function asks
  --    Razorpay whether it has them and records the answer.
  select coalesce(jsonb_agg(jsonb_build_object('refund_id', s.id, 'razorpay_payment_id', s.razorpay_payment_id)), '[]'::jsonb)
    into v_stale
    from (select r.id, p.razorpay_payment_id
            from public.refunds r join public.payments p on p.id = r.payment_id
           where r.status = 'PENDING' and r.razorpay_refund_id is null and p.razorpay_payment_id is not null
             and r.created_at < now() - interval '10 minutes'
           order by r.created_at limit 10) s;

  return jsonb_build_object('cancelled', v_cancelled, 'alerts', v_alerts, 'stale', v_stale);
end $$;
