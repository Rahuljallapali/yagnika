-- =====================================================================================
-- Bookings no Pandit accepts.
--
-- Each booking gets a deadline (accept_by): auto_cancel_hours (default 24) before the pooja, or,
-- for a booking made closer to the pooja than that, halfway between booking and the pooja (a
-- booking made 2 hours ahead waits 1 hour). When a Pandit drops out, the booking gets at least
-- half of the time left again, so the team has a chance to find someone.
--
-- Every 10 minutes pg_cron calls the booking-sweeper edge function, which runs
-- sweep_unaccepted_bookings():
--   * tells the admins about paid bookings that no Pandit can take (no one serves the address)
--     and about paid bookings still waiting for a Pandit;
--   * cancels paid bookings still without a Pandit at their deadline (no fee) and tells the
--     devotee and the admins;
--   * reserves the full refund of what was paid online; the edge function sends it to Razorpay.
--     A failed refund (usually a low Razorpay balance) is tried again every hour, up to 24 times;
--     after that the admin refunds it from the booking page.
-- =====================================================================================

alter table public.platform_settings
  add column auto_cancel_hours integer not null default 24 check (auto_cancel_hours between 2 and 72);

alter table public.bookings
  add column accept_by      timestamptz,
  add column auto_cancelled boolean not null default false;

create index bookings_accept_by_idx on public.bookings (accept_by) where status = 'PENDING' and priest_id is null;

-- The deadline for a booking that is open from p_from with the pooja at p_start.
create or replace function public.booking_accept_by(p_from timestamptz, p_start timestamptz)
returns timestamptz language sql stable security definer set search_path = public as $$
  select greatest(
    p_start - make_interval(hours => coalesce((select auto_cancel_hours from public.platform_settings where id = 1), 24)),
    p_from + (p_start - p_from) / 2);
$$;

-- Bookings that are open today keep at least half of their remaining time (no surprise cancels
-- right after this migration).
update public.bookings
   set accept_by = greatest(public.booking_accept_by(created_at, scheduled_start), now() + (scheduled_start - now()) / 2)
 where status = 'PENDING' and priest_id is null and scheduled_start > now();

create or replace function public.bookings_set_accept_by()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.accept_by := public.booking_accept_by(coalesce(new.created_at, now()), new.scheduled_start);
  elsif new.status = 'PENDING' and new.priest_id is null then
    if new.scheduled_start is distinct from old.scheduled_start then
      new.accept_by := public.booking_accept_by(now(), new.scheduled_start);
    elsif old.status is distinct from 'PENDING' or old.priest_id is not null then
      -- the Pandit dropped out or the team removed them: open again with time to find another
      new.accept_by := greatest(coalesce(old.accept_by, '-infinity'::timestamptz), public.booking_accept_by(now(), new.scheduled_start));
    end if;
  end if;
  return new;
end $$;
create trigger bookings_set_accept_by before insert or update of status, priest_id, scheduled_start on public.bookings
  for each row execute function public.bookings_set_accept_by();

-- How many Pandits can take this booking now or after the first 30 minutes (same rules as
-- nearby_leads / claim_lead_alerts, without the waiting time).
create or replace function public.booking_pandit_count(p_booking_id uuid)
returns integer language sql stable security definer set search_path = public, extensions as $$
  select count(*)::integer
  from public.bookings b
  join public.booking_private bp on bp.booking_id = b.id
  join public.poojas po on po.id = b.pooja_id
  join public.priests pr on pr.is_verified_paid and pr.verification_status = 'APPROVED' and pr.is_available
  join public.profiles pf on pf.id = pr.id and not pf.is_blocked
  where b.id = p_booking_id
    and pr.id <> b.user_id
    and not exists (select 1 from public.booking_declines d where d.booking_id = b.id and d.priest_id = pr.id)
    and (b.requested_priest_id = pr.id
         or (st_dwithin(pr.base_location, bp.location, pr.service_radius_km * 1000.0)
             and (cardinality(pr.specializations) = 0 or po.slug = any (pr.specializations))));
$$;

-- -------------------------------------------------------------------------------------
-- prepare_refund: p_admin may be null for Yagnika's own automatic refunds (the function is
-- service_role only; admin-refund always passes the signed-in admin).
-- -------------------------------------------------------------------------------------
create or replace function public.prepare_refund(
  p_kind public.refund_kind, p_id uuid, p_amount integer, p_reason text, p_admin uuid
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid; v_due integer; v_amount integer; v_left integer; v_take integer;
  v_items jsonb := '[]'::jsonb; v_pay record; v_ref uuid;
  v_booking uuid; v_order uuid;
begin
  if p_admin is not null and not exists (select 1 from public.profiles where id = p_admin and role = 'ADMIN') then raise exception 'FORBIDDEN'; end if;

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
  values (p_admin, 'refund.start', lower(p_kind::text), p_id::text, jsonb_build_object('amount', v_amount, 'reason', p_reason, 'automatic', p_admin is null));

  return jsonb_build_object('items', v_items, 'amount', v_amount);
end $$;

-- -------------------------------------------------------------------------------------
-- Booking notifications: an automatic cancellation gets its own message to the devotee.
-- (Same as 20261227000100_notification_events.sql otherwise.)
-- -------------------------------------------------------------------------------------
create or replace function public.bookings_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_actor uuid := auth.uid();
begin
  -- A Pandit took the booking (accepted, or assigned / reassigned by the team).
  if new.status = 'ACCEPTED' and new.priest_id is not null
     and (old.status is distinct from 'ACCEPTED' or old.priest_id is distinct from new.priest_id) then
    perform public.queue_notification('BOOKING_ACCEPTED', new.id, new.user_id);
    if v_actor is distinct from new.priest_id then
      perform public.queue_notification('JOB_ASSIGNED', new.id, new.priest_id);
    end if;
  end if;

  -- The team moved the job away from a Pandit (not the Pandit's own release).
  if old.priest_id is not null and old.priest_id is distinct from new.priest_id
     and v_actor is distinct from old.priest_id and new.status is distinct from 'CANCELLED' then
    perform public.queue_notification('JOB_REMOVED', new.id, old.priest_id);
  end if;

  -- The Pandit dropped out: back to finding one.
  if old.status in ('ACCEPTED', 'PRIEST_EN_ROUTE') and new.status = 'PENDING' then
    perform public.queue_notification('BOOKING_RELEASED', new.id, new.user_id);
  end if;

  if new.status = 'PRIEST_EN_ROUTE' and old.status is distinct from 'PRIEST_EN_ROUTE' then
    perform public.queue_notification('BOOKING_EN_ROUTE', new.id, new.user_id);
  end if;

  if new.status = 'COMPLETED' and old.status is distinct from 'COMPLETED' then
    perform public.queue_notification('BOOKING_COMPLETED', new.id, new.user_id);
  end if;

  if new.status = 'CANCELLED' and old.status is distinct from 'CANCELLED' then
    if new.auto_cancelled then
      perform public.queue_notification('BOOKING_NO_PANDIT', new.id, new.user_id);
    elsif new.cancelled_by is distinct from new.user_id then
      perform public.queue_notification('BOOKING_CANCELLED', new.id, new.user_id);
    end if;
    if new.priest_id is not null and new.cancelled_by is distinct from new.priest_id then
      perform public.queue_notification('JOB_CANCELLED', new.id, new.priest_id);
    end if;
  end if;

  if new.refunded_at is not null and old.refunded_at is null then
    perform public.queue_notification('BOOKING_REFUNDED', new.id, new.user_id);
  end if;
  return null;
end $$;

-- -------------------------------------------------------------------------------------
-- The sweep (service role only, from the booking-sweeper edge function).
-- Returns { skipped } or { cancelled, alerts, refunds: [prepared refund items], stale: [...] }.
-- -------------------------------------------------------------------------------------
insert into public.notify_runs (job) values ('sweeper') on conflict do nothing;

create or replace function public.sweep_unaccepted_bookings()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_admins uuid[];
  v_b record;
  v_key text;
  v_cancelled integer := 0;
  v_alerts integer := 0;
  v_items jsonb := '[]'::jsonb;
  v_prep jsonb;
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
           cancel_reason = 'No Pandit accepted in time. Cancelled automatically with a full refund.',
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

  -- 4. Refunds for automatically cancelled bookings: the first try at once, then hourly.
  for v_b in
    select b.id, public.booking_refund_due(b.id) as due, public.refundable_online('BOOKING', b.id) as online
    from public.bookings b
    where b.auto_cancelled and b.status = 'CANCELLED'
      and public.booking_refund_due(b.id) > 0
      and public.refundable_online('BOOKING', b.id) > 0
      and not exists (select 1 from public.refunds r
                      where r.booking_id = b.id and not public.refund_is_surplus(r.payment_id)
                        and (r.created_at > now() - interval '1 hour' or (r.status = 'PENDING' and r.razorpay_refund_id is null)))
      and (select count(*) from public.refunds r
            where r.booking_id = b.id and r.status = 'FAILED' and not public.refund_is_surplus(r.payment_id)) < 24
    order by b.cancelled_at
    limit 10
  loop
    begin
      v_prep := public.prepare_refund('BOOKING', v_b.id, least(v_b.due, v_b.online),
                                      'No Pandit accepted in time: automatic full refund', null);
      v_items := v_items || coalesce((select jsonb_agg(i || jsonb_build_object('booking_id', v_b.id))
                                      from jsonb_array_elements(v_prep -> 'items') i), '[]'::jsonb);
    exception when others then
      raise warning 'auto refund for booking % not prepared: %', v_b.id, sqlerrm;
    end;
  end loop;

  -- 5. Refunds reserved but never sent (the sender stopped half-way): the edge function asks
  --    Razorpay whether it has them and records the answer.
  select coalesce(jsonb_agg(jsonb_build_object('refund_id', s.id, 'razorpay_payment_id', s.razorpay_payment_id)), '[]'::jsonb)
    into v_stale
    from (select r.id, p.razorpay_payment_id
            from public.refunds r join public.payments p on p.id = r.payment_id
           where r.status = 'PENDING' and r.razorpay_refund_id is null and p.razorpay_payment_id is not null
             and r.created_at < now() - interval '10 minutes'
           order by r.created_at limit 10) s;

  return jsonb_build_object('cancelled', v_cancelled, 'alerts', v_alerts, 'refunds', v_items, 'stale', v_stale);
end $$;

revoke execute on function public.booking_accept_by(timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.booking_pandit_count(uuid) from public, anon, authenticated;
revoke execute on function public.sweep_unaccepted_bookings() from public, anon, authenticated;
revoke execute on function public.prepare_refund(public.refund_kind, uuid, integer, text, uuid) from public, anon, authenticated;
grant execute on function public.booking_accept_by(timestamptz, timestamptz) to service_role;
grant execute on function public.booking_pandit_count(uuid) to service_role;
grant execute on function public.sweep_unaccepted_bookings() to service_role;
grant execute on function public.prepare_refund(public.refund_kind, uuid, integer, text, uuid) to service_role;

-- Every 10 minutes. The function is public (no login) but safe: it only acts on what the
-- database says is due, and runs at most once every 2 minutes.
select cron.schedule(
  'yagnika-booking-sweeper', '*/10 * * * *',
  $$ select net.http_post(url := 'https://abhdxwjrekiblvgzfutp.supabase.co/functions/v1/booking-sweeper',
                          body := '{}'::jsonb, timeout_milliseconds := 60000) $$
);
