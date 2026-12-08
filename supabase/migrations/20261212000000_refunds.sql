-- =====================================================================================
-- Cancellation policy + refunds (automatic through Razorpay, or recorded as manual)
--
-- Pooja bookings (devotee cancels):
--   * before any Pandit accepts, or ≥ free_cancel_hours (24) before the muhurat → no fee
--   * between last_minute_hours (4) and free_cancel_hours                       → late_cancel_fee_percent (10%) of the booking value
--   * < last_minute_hours, or once the Pandit is on the way                     → last_minute_fee_percent (50%) of the booking value
--   The fee is never more than what was paid, and is credited to the assigned Pandit (payouts).
--   Cancelled by Yagnika / the Pandit → no fee. Tips are never refunded.
-- Samagri delivery orders: cancellable until packed → full refund. Delivered items: admin may refund
--   any amount for damaged / wrong / missing items.
-- Pandit joining fee: refundable while the application is PENDING (withdrawn) or REJECTED.
--
-- Refund flow: the admin-refund Edge Function calls prepare_refund() (service role), which reserves
-- the amount on the Razorpay payments and creates `refunds` rows; it then calls Razorpay and reports
-- back via complete_refund() / fail_refund(). Razorpay's refund.processed / refund.failed webhooks
-- update the final status. Cash or off-platform refunds are recorded as MANUAL.
-- =====================================================================================

alter table public.platform_settings
  add column free_cancel_hours        integer not null default 24 check (free_cancel_hours between 1 and 168),
  add column last_minute_hours        integer not null default 4  check (last_minute_hours between 0 and 48),
  add column late_cancel_fee_percent  integer not null default 10 check (late_cancel_fee_percent between 0 and 100),
  add column last_minute_fee_percent  integer not null default 50 check (last_minute_fee_percent between 0 and 100),
  -- business details shown on the Contact / policy pages and receipts
  add column legal_name        text,
  add column support_email     text check (support_email is null or support_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  add column business_address  text,
  add column gstin             text check (gstin is null or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  add constraint platform_settings_cancel_window check (last_minute_hours < free_cancel_hours);

alter table public.bookings add column cancellation_fee integer not null default 0 check (cancellation_fee >= 0);
alter table public.payments add column refunded_paise integer not null default 0 check (refunded_paise >= 0);

create type public.refund_kind as enum ('BOOKING', 'ORDER', 'ONBOARDING');
create type public.refund_status as enum ('PENDING', 'PROCESSED', 'FAILED', 'MANUAL');

create table public.refunds (
  id                  uuid primary key default gen_random_uuid(),
  kind                public.refund_kind not null,
  user_id             uuid not null references public.profiles (id) on delete cascade,   -- who receives the money
  booking_id          uuid references public.bookings (id) on delete set null,
  samagri_order_id    uuid references public.samagri_orders (id) on delete set null,
  payment_id          uuid references public.payments (id) on delete set null,           -- null for MANUAL refunds
  amount              integer not null check (amount > 0),                               -- ₹
  status              public.refund_status not null,
  razorpay_refund_id  text unique,
  reason              text,
  error               text,
  raw                 jsonb,
  created_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  processed_at        timestamptz
);
create index refunds_booking_idx on public.refunds (booking_id);
create index refunds_order_idx on public.refunds (samagri_order_id);
create index refunds_user_idx on public.refunds (user_id, created_at desc);
create index refunds_created_idx on public.refunds (created_at desc);

-- -------------------------------------------------------------------------------------
-- Policy
-- -------------------------------------------------------------------------------------
-- Fee (₹) a devotee pays for cancelling now, and which rule applies.
create or replace function public.booking_cancellation_fee(p_b public.bookings)
returns table (fee integer, rule text)
language plpgsql stable security definer set search_path = public as $$
declare s public.platform_settings; v_hours numeric; v_pct integer; v_rule text;
begin
  select * into s from public.platform_settings where id = 1;
  v_hours := extract(epoch from (p_b.scheduled_start - now())) / 3600.0;
  if p_b.status = 'PENDING' or p_b.priest_id is null then
    v_rule := 'FREE'; v_pct := 0;
  elsif p_b.status = 'PRIEST_EN_ROUTE' or v_hours < s.last_minute_hours then
    v_rule := 'LAST_MINUTE'; v_pct := s.last_minute_fee_percent;
  elsif v_hours < s.free_cancel_hours then
    v_rule := 'LATE'; v_pct := s.late_cancel_fee_percent;
  else
    v_rule := 'FREE'; v_pct := 0;
  end if;
  return query select least(p_b.amount_paid, ceil(p_b.total_amount * v_pct / 100.0)::integer), v_rule;
end $$;

-- What the devotee would get back if they cancelled now (shown before they confirm).
create or replace function public.preview_cancellation(p_booking_id uuid)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_b public.bookings; v_fee integer; v_rule text; s public.platform_settings;
begin
  select * into v_b from public.bookings where id = p_booking_id;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.user_id <> auth.uid() and not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into s from public.platform_settings where id = 1;
  if v_b.status not in ('PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE') then
    return json_build_object('can_cancel', false, 'paid', v_b.amount_paid, 'fee', 0, 'refund', 0, 'rule', null);
  end if;
  select c.fee, c.rule into v_fee, v_rule from public.booking_cancellation_fee(v_b) c;
  return json_build_object(
    'can_cancel', true, 'paid', v_b.amount_paid, 'fee', v_fee, 'refund', v_b.amount_paid - v_fee, 'rule', v_rule,
    'hours_before', round((extract(epoch from (v_b.scheduled_start - now())) / 3600.0)::numeric, 1),
    'free_cancel_hours', s.free_cancel_hours, 'last_minute_hours', s.last_minute_hours,
    'late_cancel_fee_percent', s.late_cancel_fee_percent, 'last_minute_fee_percent', s.last_minute_fee_percent);
end $$;

-- cancel_booking now applies the policy when the devotee cancels (Yagnika / admin cancellations are free).
create or replace function public.cancel_booking(p_booking_id uuid, p_reason text default null)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_fee integer := 0;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.user_id <> auth.uid() and not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if v_b.status not in ('PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE') then raise exception 'INVALID_STATUS'; end if;
  if v_b.user_id = auth.uid() then
    select c.fee into v_fee from public.booking_cancellation_fee(v_b) c;
  end if;
  update public.bookings
     set status = 'CANCELLED', cancelled_at = now(), cancelled_by = auth.uid(),
         cancel_reason = nullif(left(trim(coalesce(p_reason, '')), 500), ''),
         cancellation_fee = coalesce(v_fee, 0)
   where id = p_booking_id returning * into v_b;
  return v_b;
end $$;

-- -------------------------------------------------------------------------------------
-- Amounts due
-- -------------------------------------------------------------------------------------
create or replace function public.booking_refund_due(p_booking_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  select case when b.status = 'CANCELLED'
              then greatest(0, b.amount_paid - b.cancellation_fee
                               - coalesce((select sum(r.amount) from public.refunds r where r.booking_id = b.id and r.status <> 'FAILED'), 0))::integer
              else 0 end
  from public.bookings b where b.id = p_booking_id;
$$;

create or replace function public.order_refund_due(p_order_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  select case when o.status = 'CANCELLED' and o.payment_status = 'PAID' and o.fulfilment = 'DELIVERY'
              then greatest(0, o.total_amount
                               - coalesce((select sum(r.amount) from public.refunds r where r.samagri_order_id = o.id and r.status <> 'FAILED'), 0))::integer
              else 0 end
  from public.samagri_orders o where o.id = p_order_id;
$$;

-- Online money still refundable on an entity's Razorpay payments (₹).
create or replace function public.refundable_online(p_kind public.refund_kind, p_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(p.amount_paise - p.refunded_paise), 0)::integer / 100
  from public.payments p
  where p.method = 'RAZORPAY' and p.status in ('CAPTURED', 'REFUNDED') and p.razorpay_payment_id is not null
    and case p_kind
          when 'BOOKING' then p.booking_id = p_id and p.purpose in ('BOOKING_ADVANCE', 'BOOKING_BALANCE')
          when 'ORDER' then p.samagri_order_id = p_id and p.purpose = 'SAMAGRI_ORDER'
          else p.user_id = p_id and p.purpose = 'PRIEST_ONBOARDING'
        end;
$$;

-- -------------------------------------------------------------------------------------
-- Refund flow (service role — called by the admin-refund Edge Function)
-- -------------------------------------------------------------------------------------
-- p_amount: null = the amount due under the policy. Required for delivered orders (damage claims).
-- Returns {"items":[{refund_id, razorpay_payment_id, amount_paise}], "amount": ₹, "online": ₹}.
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

-- After Razorpay accepted (status 'pending' or 'processed') — or from the refund.processed webhook.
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
end $$;

-- Webhook helper: find a refund by Razorpay id or by the refund_id we put in its notes.
create or replace function public.refund_by_razorpay(p_razorpay_refund_id text, p_refund_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.refunds where razorpay_refund_id = p_razorpay_refund_id or id = p_refund_id
  order by (razorpay_refund_id = p_razorpay_refund_id) desc nulls last limit 1;
$$;

-- -------------------------------------------------------------------------------------
-- Manual refunds (cash / bank transfer done outside Razorpay)
-- -------------------------------------------------------------------------------------
create or replace function public.admin_mark_refunded(p_booking_id uuid)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_due integer;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  v_due := public.booking_refund_due(p_booking_id);
  if v_b.status <> 'CANCELLED' or v_due <= 0 then raise exception 'INVALID_STATUS'; end if;
  insert into public.refunds (kind, user_id, booking_id, amount, status, reason, created_by, processed_at)
  values ('BOOKING', v_b.user_id, v_b.id, v_due, 'MANUAL', 'Refunded outside Razorpay (cash / bank transfer)', auth.uid(), now());
  update public.bookings set refunded_at = now() where id = p_booking_id returning * into v_b;
  perform public.log_admin_action('refund.manual', 'booking', p_booking_id::text, jsonb_build_object('amount', v_due));
  return v_b;
end $$;

create or replace function public.admin_mark_samagri_refunded(p_order_id uuid)
returns public.samagri_orders language plpgsql security definer set search_path = public as $$
declare v_o public.samagri_orders; v_due integer;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_o from public.samagri_orders where id = p_order_id for update;
  if v_o.id is null then raise exception 'ORDER_NOT_FOUND'; end if;
  v_due := public.order_refund_due(p_order_id);
  if v_due <= 0 then raise exception 'INVALID_STATUS'; end if;
  insert into public.refunds (kind, user_id, samagri_order_id, amount, status, reason, created_by, processed_at)
  values ('ORDER', v_o.user_id, v_o.id, v_due, 'MANUAL', 'Refunded outside Razorpay (cash / bank transfer)', auth.uid(), now());
  update public.samagri_orders set refunded_at = now() where id = p_order_id returning * into v_o;
  perform public.log_admin_action('refund.manual', 'order', p_order_id::text, jsonb_build_object('amount', v_due));
  return v_o;
end $$;

-- -------------------------------------------------------------------------------------
-- Pandits are credited the cancellation fee for bookings they were assigned to
-- -------------------------------------------------------------------------------------
create or replace function public.priest_balance_rows(p_priest_id uuid default null)
returns table (
  priest_id uuid, full_name text, completed_bookings integer, earned integer, cash_collected integer,
  paid_to_priest integer, received_from_priest integer, balance integer, last_payout_at timestamptz
) language sql stable security definer set search_path = public as $$
  with x as (
    select p.id, p.full_name,
      (select count(*) from public.bookings b where b.priest_id = p.id and b.status = 'COMPLETED')::integer as n,
      ((select coalesce(sum(b.dakshina_amount + b.tip_amount), 0) from public.bookings b
         where b.priest_id = p.id and b.status = 'COMPLETED')
       + (select coalesce(sum(b.cancellation_fee), 0) from public.bookings b
           where b.priest_id = p.id and b.status = 'CANCELLED'))::integer as earned,
      (select coalesce(sum(pay.amount_paise), 0) / 100 from public.payments pay join public.bookings b on b.id = pay.booking_id
        where b.priest_id = p.id and b.status = 'COMPLETED' and pay.method = 'CASH' and pay.status = 'CAPTURED')::integer as cash,
      (select coalesce(sum(amount), 0) from public.priest_payouts o where o.priest_id = p.id and o.direction = 'TO_PRIEST')::integer as paid,
      (select coalesce(sum(amount), 0) from public.priest_payouts o where o.priest_id = p.id and o.direction = 'FROM_PRIEST')::integer as received,
      (select max(paid_at) from public.priest_payouts o where o.priest_id = p.id) as last_at
    from public.priests p
    where p_priest_id is null or p.id = p_priest_id
  )
  select id, full_name, n, earned, cash, paid, received, earned - cash - paid + received, last_at
  from x
  where p_priest_id is not null or n > 0 or earned > 0 or paid > 0 or received > 0
  order by earned - cash - paid + received desc, full_name;
$$;

-- Dashboard: refunds due now follow the policy (amount paid − cancellation fee − already refunded)
create or replace function public.admin_refunds_due()
returns integer language sql stable security definer set search_path = public as $$
  select (coalesce((select sum(public.booking_refund_due(b.id)) from public.bookings b where b.status = 'CANCELLED' and b.amount_paid > 0), 0)
        + coalesce((select sum(public.order_refund_due(o.id)) from public.samagri_orders o where o.status = 'CANCELLED' and o.payment_status = 'PAID'), 0))::integer;
$$;

-- -------------------------------------------------------------------------------------
-- RLS, grants
-- -------------------------------------------------------------------------------------
alter table public.refunds enable row level security;
create policy refunds_select on public.refunds for select to authenticated using (user_id = auth.uid() or public.is_admin());
grant select on public.refunds to authenticated;
grant all on public.refunds to service_role;

revoke execute on function public.booking_cancellation_fee(public.bookings) from public, anon, authenticated;
revoke execute on function public.prepare_refund(public.refund_kind, uuid, integer, text, uuid) from public, anon, authenticated;
revoke execute on function public.complete_refund(uuid, text, boolean, jsonb) from public, anon, authenticated;
revoke execute on function public.fail_refund(uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public.refund_by_razorpay(text, uuid) from public, anon, authenticated;
grant execute on function public.prepare_refund(public.refund_kind, uuid, integer, text, uuid) to service_role;
grant execute on function public.complete_refund(uuid, text, boolean, jsonb) to service_role;
grant execute on function public.fail_refund(uuid, text, jsonb) to service_role;
grant execute on function public.refund_by_razorpay(text, uuid) to service_role;

revoke execute on function public.preview_cancellation(uuid) from anon;
revoke execute on function public.booking_refund_due(uuid) from public, anon, authenticated;
revoke execute on function public.order_refund_due(uuid) from public, anon, authenticated;
revoke execute on function public.refundable_online(public.refund_kind, uuid) from public, anon, authenticated;
revoke execute on function public.admin_refunds_due() from public, anon, authenticated;

-- Admin: refund position of one booking / order / Pandit joining fee (for the Refund buttons)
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
                          where r.status <> 'FAILED' and case p_kind when 'BOOKING' then r.booking_id = p_id
                                                                     when 'ORDER' then r.samagri_order_id = p_id
                                                                     else r.kind = 'ONBOARDING' and r.user_id = p_id end), 0),
    'pending', coalesce((select sum(amount) from public.refunds r
                         where r.status = 'PENDING' and case p_kind when 'BOOKING' then r.booking_id = p_id
                                                                    when 'ORDER' then r.samagri_order_id = p_id
                                                                    else r.kind = 'ONBOARDING' and r.user_id = p_id end), 0));
end $$;
revoke execute on function public.admin_refund_status(public.refund_kind, uuid) from anon;

-- Dashboard stats: refunds_due follows the cancellation policy
create or replace function public.admin_dashboard_stats()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  return json_build_object(
    'total_users',           (select count(*) from public.profiles where role = 'USER'),
    'total_priests',         (select count(*) from public.priests),
    'active_priests',        (select count(*) from public.priests where is_verified_paid and verification_status = 'APPROVED'),
    'pending_verifications', (select count(*) from public.priests where verification_status = 'PENDING' and id_proof_path is not null),
    'suspended_priests',     (select count(*) from public.priests where verification_status = 'SUSPENDED'),
    'blocked_users',         (select count(*) from public.profiles where is_blocked),
    'total_bookings',        (select count(*) from public.bookings),
    'open_bookings',         (select count(*) from public.bookings where status in ('PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS')),
    'unassigned_bookings',   (select count(*) from public.bookings where status = 'PENDING' and priest_id is null and scheduled_start > now()),
    'urgent_unassigned',     (select count(*) from public.bookings where status = 'PENDING' and priest_id is null
                                and scheduled_start > now() and scheduled_start < now() + interval '24 hours'),
    'completed_bookings',    (select count(*) from public.bookings where status = 'COMPLETED'),
    'cancelled_bookings',    (select count(*) from public.bookings where status = 'CANCELLED'),
    'gross_collected',       (select coalesce(sum(amount_paise), 0) / 100 from public.payments where status = 'CAPTURED'),
    'onboarding_revenue',    (select coalesce(sum(amount_paise), 0) / 100 from public.payments where status = 'CAPTURED' and purpose = 'PRIEST_ONBOARDING'),
    'platform_fee_revenue',  (select coalesce(sum(platform_fee), 0) from public.bookings where status = 'COMPLETED'),
    'tips_total',            (select coalesce(sum(tip_amount), 0) from public.bookings),
    'refunds_due',           public.admin_refunds_due(),
    'samagri_orders_open',   (select count(*) from public.samagri_orders where fulfilment = 'DELIVERY' and status in ('PLACED', 'PACKED', 'OUT_FOR_DELIVERY')),
    'samagri_sales',         (select coalesce(sum(total_amount), 0) from public.samagri_orders
                               where (fulfilment = 'DELIVERY' and payment_status = 'PAID' and status <> 'CANCELLED')
                                  or (fulfilment = 'WITH_PRIEST' and status = 'DELIVERED'
                                      and exists (select 1 from public.bookings b
                                                  where b.id = samagri_orders.booking_id and b.payment_status = 'PAID'))),
    'low_stock_items',       (select count(*) from public.samagri_items where track_stock and is_available and stock_qty > 0 and stock_qty <= low_stock_at),
    'out_of_stock_items',    (select count(*) from public.samagri_items where track_stock and is_available and stock_qty <= 0),
    'payouts_due',           (select coalesce(sum(balance), 0) from public.priest_balance_rows(null) where balance > 0),
    'hidden_reviews',        (select count(*) from public.reviews where is_hidden)
  );
end $$;