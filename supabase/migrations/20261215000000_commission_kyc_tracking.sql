-- =====================================================================================
-- 1. Commission booking model
--    At booking the devotee pays ONLINE to Yagnika: commission_percent (20%) of the dakshina
--    (Yagnika's commission) + the full Samagri kit (Yagnika supplies it). The ₹49 platform fee is
--    dropped (platform_fee = 0). The rest of the dakshina (80%) the devotee pays the Pandit
--    directly (cash / UPI) after the pooja — bookings.direct_balance. Pay-after-pooja online is gone:
--    every new booking is confirmed by the online part (or by an offer covering it).
--    The commission is fixed at booking time; if Admin later sets a different final dakshina
--    ("₹X onwards" poojas), only the direct balance to the Pandit changes.
--    Pandit payouts: Yagnika owes the Pandit only money it collected for them online (tips, and
--    late-cancellation fees); for legacy bookings (no commission) the old rules still apply.
-- 2. Pandit KYC & payout account: masked Aadhaar (document + last 4 digits only — full Aadhaar
--    numbers are never stored), bank account and/or UPI. Required before a Pandit is approved.
-- 3. Live location while the Pandit is "On the way" (like delivery apps): the Pandit's app sends
--    GPS points; the devotee of that booking sees them on a map. Cleared when the status changes.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- 1. Commission model
-- -------------------------------------------------------------------------------------
alter table public.platform_settings
  add column commission_percent integer not null default 20 check (commission_percent between 0 and 100);
update public.platform_settings set platform_fee = 0 where id = 1;
alter table public.platform_settings alter column platform_fee set default 0;

alter table public.bookings
  add column commission_amount integer check (commission_amount is null or commission_amount >= 0),   -- null = legacy booking
  add column direct_balance integer generated always as (
    case when commission_amount is null then null else greatest(0, dakshina_amount - commission_amount) end
  ) stored;   -- what the devotee pays the Pandit directly

-- -------------------------------------------------------------------------------------
-- 2. Pandit KYC & payout account
-- -------------------------------------------------------------------------------------
create table public.priest_kyc (
  priest_id            uuid primary key references public.priests (id) on delete cascade,
  aadhaar_last4        text not null check (aadhaar_last4 ~ '^[0-9]{4}$'),
  aadhaar_doc_path     text not null,          -- masked Aadhaar (UIDAI download hides the first 8 digits), in priest-documents
  account_holder_name  text check (account_holder_name is null or char_length(account_holder_name) between 2 and 120),
  account_number       text check (account_number is null or account_number ~ '^[0-9]{9,18}$'),
  ifsc                 text check (ifsc is null or ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  bank_name            text,
  upi_id               text check (upi_id is null or upi_id ~ '^[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9.-]{1,64}$'),
  payout_changed_at    timestamptz not null default now(),   -- admin sees recent changes before paying
  updated_at           timestamptz not null default now(),
  check ((account_number is not null and ifsc is not null and account_holder_name is not null) or upi_id is not null),
  check ((account_number is null) = (ifsc is null))
);
create trigger priest_kyc_touch before update on public.priest_kyc for each row execute function public.touch_updated_at();

create or replace function public.upsert_my_priest_kyc(
  p_aadhaar_last4 text, p_aadhaar_doc_path text,
  p_account_holder_name text default null, p_account_number text default null, p_ifsc text default null,
  p_bank_name text default null, p_upi_id text default null
) returns public.priest_kyc language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_acc text := nullif(regexp_replace(coalesce(p_account_number, ''), '\s', '', 'g'), '');
  v_ifsc text := nullif(upper(trim(coalesce(p_ifsc, ''))), '');
  v_upi text := nullif(lower(trim(coalesce(p_upi_id, ''))), '');
  v_name text := nullif(trim(coalesce(p_account_holder_name, '')), '');
  v_old public.priest_kyc;
  v_row public.priest_kyc;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not exists (select 1 from public.priests where id = v_uid) then raise exception 'PRIEST_PROFILE_MISSING'; end if;
  if coalesce(p_aadhaar_last4, '') !~ '^[0-9]{4}$' then raise exception 'INVALID_AADHAAR'; end if;
  if coalesce(p_aadhaar_doc_path, '') = '' or split_part(p_aadhaar_doc_path, '/', 1) <> v_uid::text then raise exception 'INVALID_AADHAAR'; end if;
  if v_acc is not null and v_acc !~ '^[0-9]{9,18}$' then raise exception 'INVALID_ACCOUNT'; end if;
  if v_ifsc is not null and v_ifsc !~ '^[A-Z]{4}0[A-Z0-9]{6}$' then raise exception 'INVALID_IFSC'; end if;
  if (v_acc is null) <> (v_ifsc is null) or (v_acc is not null and v_name is null) then raise exception 'INVALID_ACCOUNT'; end if;
  if v_upi is not null and v_upi !~ '^[a-z0-9._-]{2,64}@[a-z][a-z0-9.-]{1,64}$' then raise exception 'INVALID_UPI'; end if;
  if v_acc is null and v_upi is null then raise exception 'PAYOUT_ACCOUNT_REQUIRED'; end if;

  select * into v_old from public.priest_kyc where priest_id = v_uid;
  insert into public.priest_kyc as k (priest_id, aadhaar_last4, aadhaar_doc_path, account_holder_name, account_number, ifsc, bank_name, upi_id)
  values (v_uid, p_aadhaar_last4, p_aadhaar_doc_path, v_name, v_acc, v_ifsc, nullif(trim(coalesce(p_bank_name, '')), ''), v_upi)
  on conflict (priest_id) do update set
    aadhaar_last4 = excluded.aadhaar_last4,
    aadhaar_doc_path = excluded.aadhaar_doc_path,
    account_holder_name = excluded.account_holder_name,
    account_number = excluded.account_number,
    ifsc = excluded.ifsc,
    bank_name = excluded.bank_name,
    upi_id = excluded.upi_id,
    payout_changed_at = case
      when k.account_number is distinct from excluded.account_number or k.ifsc is distinct from excluded.ifsc
        or k.upi_id is distinct from excluded.upi_id then now() else k.payout_changed_at end
  returning * into v_row;

  if v_old.priest_id is not null and (v_old.account_number is distinct from v_acc or v_old.ifsc is distinct from v_ifsc or v_old.upi_id is distinct from v_upi) then
    insert into public.admin_audit_log (admin_id, action, entity, entity_id, details)
    values (null, 'priest.payout_account_changed', 'priest', v_uid::text, '{}'::jsonb);
  end if;
  return v_row;
end $$;

create or replace function public.priest_kyc_complete(p_priest_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.priest_kyc k join public.priests p on p.id = k.priest_id
                 where k.priest_id = p_priest_id and p.phone ~ '^[6-9][0-9]{9}$');
$$;

-- -------------------------------------------------------------------------------------
-- 3. Live location while "On the way"
-- -------------------------------------------------------------------------------------
create table public.booking_live_locations (
  booking_id   uuid primary key references public.bookings (id) on delete cascade,
  priest_id    uuid not null references public.priests (id) on delete cascade,
  lat          double precision not null check (lat between -90 and 90),
  lng          double precision not null check (lng between -180 and 180),
  accuracy_m   real check (accuracy_m is null or accuracy_m >= 0),
  heading      real,
  speed_mps    real,
  updated_at   timestamptz not null default now()
);

create or replace function public.update_my_live_location(
  p_booking_id uuid, p_lat double precision, p_lng double precision,
  p_accuracy real default null, p_heading real default null, p_speed real default null
) returns timestamptz language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_last timestamptz;
begin
  select * into v_b from public.bookings where id = p_booking_id;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.priest_id is distinct from auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_b.status <> 'PRIEST_EN_ROUTE' then raise exception 'LOCATION_NOT_ALLOWED'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'INVALID_LOCATION'; end if;

  select updated_at into v_last from public.booking_live_locations where booking_id = p_booking_id;
  if v_last is not null and v_last > now() - interval '4 seconds' then return v_last; end if;   -- throttle

  insert into public.booking_live_locations (booking_id, priest_id, lat, lng, accuracy_m, heading, speed_mps, updated_at)
  values (p_booking_id, auth.uid(), p_lat, p_lng, p_accuracy, p_heading, p_speed, now())
  on conflict (booking_id) do update set
    lat = excluded.lat, lng = excluded.lng, accuracy_m = excluded.accuracy_m, heading = excluded.heading,
    speed_mps = excluded.speed_mps, updated_at = excluded.updated_at;
  return now();
end $$;

-- Location sharing ends as soon as the booking leaves "On the way".
create or replace function public.clear_live_location()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and new.status <> 'PRIEST_EN_ROUTE' then
    delete from public.booking_live_locations where booking_id = new.id;
  end if;
  return null;
end $$;
create trigger bookings_clear_live_location after update of status on public.bookings
  for each row execute function public.clear_live_location();

-- -------------------------------------------------------------------------------------
-- Leads show the Pandit what they collect directly
-- -------------------------------------------------------------------------------------
drop function public.nearby_leads();
create function public.nearby_leads()
returns table (
  booking_id uuid, booking_code text, pooja_id uuid, pooja_name text, pooja_slug text, deity text,
  duration_minutes integer, scheduled_start timestamptz, scheduled_end timestamptz, muhurat_label text,
  samagri_option public.samagri_option, dakshina_amount integer, samagri_amount integer, total_amount integer,
  payment_option public.payment_option, payment_status public.booking_payment_status,
  locality text, city text, pincode text, distance_km double precision, is_direct_request boolean,
  created_at timestamptz, commission_amount integer, direct_balance integer
) language plpgsql stable security definer set search_path = public, extensions as $$
#variable_conflict use_column
declare v_me public.priests;
begin
  select * into v_me from public.priests where id = auth.uid();
  if v_me.id is null then raise exception 'PRIEST_PROFILE_MISSING'; end if;
  if not (v_me.is_verified_paid and v_me.verification_status = 'APPROVED') then raise exception 'PRIEST_NOT_ACTIVE'; end if;
  if not v_me.is_available then return; end if;  -- "Away" priests receive no leads

  return query
  select b.id, b.booking_code, po.id, po.name, po.slug, po.deity, po.duration_minutes,
         b.scheduled_start, b.scheduled_end, b.muhurat_label, b.samagri_option,
         b.dakshina_amount, b.samagri_amount, b.total_amount, b.payment_option, b.payment_status,
         b.locality, b.city, b.pincode,
         (round((st_distance(v_me.base_location, bp.location) / 1000.0)::numeric * 2) / 2)::double precision,
         coalesce(b.requested_priest_id = v_me.id, false),
         b.created_at, b.commission_amount, b.direct_balance
  from public.bookings b
  join public.booking_private bp on bp.booking_id = b.id
  join public.poojas po on po.id = b.pooja_id
  where b.status = 'PENDING'
    and b.priest_id is null
    and b.scheduled_start > now()
    and b.user_id <> v_me.id
    and (b.payment_option = 'PAY_AFTER' or b.payment_status <> 'UNPAID')
    and not exists (select 1 from public.booking_declines d where d.booking_id = b.id and d.priest_id = v_me.id)
    and (
      b.requested_priest_id = v_me.id
      or ((b.requested_priest_id is null or b.requested_at < now() - interval '30 minutes')
          and st_dwithin(v_me.base_location, bp.location, v_me.service_radius_km * 1000.0)
          and (cardinality(v_me.specializations) = 0 or po.slug = any (v_me.specializations)))
    )
  order by coalesce(b.requested_priest_id = v_me.id, false) desc, st_distance(v_me.base_location, bp.location) asc, b.scheduled_start asc
  limit 100;
end $$;

-- -------------------------------------------------------------------------------------
-- create_booking: commission model
-- -------------------------------------------------------------------------------------
create or replace function public.create_booking(
  p_pooja_id         uuid,
  p_scheduled_start  timestamptz,
  p_muhurat_label    text,
  p_samagri_option   public.samagri_option,
  p_payment_option   public.payment_option,
  p_assignment_mode  public.assignment_mode,
  p_priest_id        uuid,
  p_contact_name     text,
  p_contact_phone    text,
  p_address_line     text,
  p_locality         text,
  p_city             text,
  p_pincode          text,
  p_lat              double precision,
  p_lng              double precision,
  p_notes            text default null,
  p_samagri_items    jsonb default null,     -- KIT only: [{item_id, qty}]; null = the pooja's default kit
  p_coupon_code      text default null       -- null = apply the best automatic offer, if any
) returns public.bookings language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid();
  v_pooja public.poojas;
  v_settings public.platform_settings;
  v_phone text := right(regexp_replace(coalesce(p_contact_phone, ''), '\D', '', 'g'), 10);
  v_cart jsonb;
  v_samagri integer;
  v_order_amount integer;
  v_discount integer := 0;
  v_commission integer;
  v_res record;
  v_total integer;
  v_advance integer;
  v_booking public.bookings;
  v_order public.samagri_orders;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if coalesce(public.my_role()::text, '') not in ('USER', 'ADMIN') then raise exception 'NOT_A_DEVOTEE'; end if;

  select * into v_pooja from public.poojas where id = p_pooja_id and is_active;
  if v_pooja.id is null then raise exception 'POOJA_NOT_FOUND'; end if;
  if p_scheduled_start is null or p_scheduled_start < now() + interval '2 hours'
     or p_scheduled_start > now() + interval '180 days' then raise exception 'INVALID_SCHEDULE'; end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then raise exception 'INVALID_PHONE'; end if;
  if coalesce(p_pincode, '') !~ '^[1-9][0-9]{5}$' then raise exception 'INVALID_PINCODE'; end if;
  if char_length(trim(coalesce(p_address_line, ''))) < 5 or char_length(trim(coalesce(p_contact_name, ''))) < 2
     or char_length(trim(coalesce(p_locality, ''))) < 2 or char_length(trim(coalesce(p_city, ''))) < 2 then
    raise exception 'INVALID_ADDRESS';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'INVALID_LOCATION';
  end if;

  if p_assignment_mode = 'MANUAL' then
    if p_priest_id is null or not exists (
      select 1 from public.priests p
      where p.id = p_priest_id and p.is_verified_paid and p.verification_status = 'APPROVED' and p.is_available
        and st_dwithin(p.base_location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography, p.service_radius_km * 1000.0)
    ) then
      raise exception 'PRIEST_UNAVAILABLE';
    end if;
  end if;

  -- Samagri: an itemised cart when items are priced; otherwise the legacy fixed kit price.
  v_samagri := 0;
  if p_samagri_option = 'KIT' then
    if p_samagri_items is not null and jsonb_array_length(p_samagri_items) = 0 then raise exception 'EMPTY_CART'; end if;
    v_cart := coalesce(p_samagri_items, public.pooja_default_cart(v_pooja.id));
    if jsonb_array_length(v_cart) > 0 then
      select coalesce(sum(line_total), 0) into v_samagri from public.price_samagri_cart(v_cart);
    else
      v_cart := null;
      v_samagri := v_pooja.samagri_kit_price;
    end if;
  end if;

  -- Commission model (mirrors packages/shared/src/pricing.ts). Paid online now (to Yagnika):
  -- commission (% of dakshina) + Samagri kit + platform fee âˆ’ offer discount. The rest of the
  -- dakshina is paid to the Pandit directly after the pooja. Offers only reduce Yagnika's part.
  select * into v_settings from public.platform_settings where id = 1;
  v_commission := ceil(v_pooja.base_dakshina * v_settings.commission_percent / 100.0)::integer;
  v_order_amount := v_commission + v_samagri + v_settings.platform_fee;
  select * into v_res from public.resolve_offer(v_uid, 'BOOKING', v_pooja.id, v_order_amount, v_cart, p_coupon_code);
  v_discount := least(coalesce(v_res.discount, 0), v_order_amount);
  v_total := v_pooja.base_dakshina + v_samagri + v_settings.platform_fee - v_discount;
  v_advance := v_order_amount - v_discount;

  insert into public.bookings (
    booking_code, user_id, pooja_id, requested_priest_id, requested_at, assignment_mode, scheduled_start, scheduled_end,
    muhurat_label, samagri_option, dakshina_amount, samagri_amount, platform_fee, discount_amount, coupon_code, offer_id,
    total_amount, payment_option, advance_amount, payment_status, locality, city, pincode, notes, commission_amount
  ) values (
    'YG-' || upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 8)),
    v_uid, v_pooja.id, case when p_assignment_mode = 'MANUAL' then p_priest_id end,
    case when p_assignment_mode = 'MANUAL' then now() end, p_assignment_mode,
    -- variable-length poojas reserve the Pandit for the longest duration (duration_max_minutes, added in the next migration)
    p_scheduled_start, p_scheduled_start + make_interval(mins => coalesce(v_pooja.duration_max_minutes, v_pooja.duration_minutes)),
    left(trim(coalesce(p_muhurat_label, '')), 120), p_samagri_option, v_pooja.base_dakshina, v_samagri,
    v_settings.platform_fee, v_discount, case when v_discount > 0 then v_res.code end,
    case when v_discount > 0 then v_res.offer_id end, v_total, 'ADVANCE'::public.payment_option, v_advance,
    case when v_advance = 0 then 'ADVANCE_PAID'::public.booking_payment_status else 'UNPAID'::public.booking_payment_status end,
    trim(p_locality), trim(p_city), trim(p_pincode), nullif(left(trim(coalesce(p_notes, '')), 1000), ''), v_commission
  ) returning * into v_booking;

  insert into public.booking_private (booking_id, contact_name, contact_phone, address_line, lat, lng)
  values (v_booking.id, trim(p_contact_name), v_phone, trim(p_address_line), p_lat, p_lng);

  insert into public.booking_otps (booking_id, otp)
  values (v_booking.id, lpad((floor(random() * 10000))::integer::text, 4, '0'));

  if v_discount > 0 then
    insert into public.offer_redemptions (offer_id, user_id, booking_id, discount_amount)
    values (v_res.offer_id, v_uid, v_booking.id, v_discount);
  end if;

  if v_cart is not null then
    v_order := public.insert_samagri_order(
      v_uid, v_cart, 'WITH_PRIEST', v_pooja.id, v_booking.id,
      null, null, null, null, null, null, null, null, null);
  end if;

  if p_assignment_mode = 'AUTO' then
    perform public.assign_best_priest(v_booking.id);
  end if;

  select * into v_booking from public.bookings where id = v_booking.id;
  return v_booking;
end $$;

-- Pandit balance: for commission bookings Yagnika owes only what it collected online for the Pandit
create or replace function public.priest_balance_rows(p_priest_id uuid default null)
returns table (
  priest_id uuid, full_name text, completed_bookings integer, earned integer, cash_collected integer,
  paid_to_priest integer, received_from_priest integer, balance integer, last_payout_at timestamptz
) language sql stable security definer set search_path = public as $$
  with x as (
    select p.id, p.full_name,
      (select count(*) from public.bookings b where b.priest_id = p.id and b.status = 'COMPLETED')::integer as n,
      ((select coalesce(sum(b.dakshina_amount - coalesce(b.commission_amount, 0) + b.tip_amount), 0) from public.bookings b
         where b.priest_id = p.id and b.status = 'COMPLETED')
       + (select coalesce(sum(b.cancellation_fee), 0) from public.bookings b
           where b.priest_id = p.id and b.status = 'CANCELLED'))::integer as earned,
      ((select coalesce(sum(pay.amount_paise), 0) / 100 from public.payments pay join public.bookings b on b.id = pay.booking_id
         where b.priest_id = p.id and b.status = 'COMPLETED' and b.commission_amount is null and pay.method = 'CASH' and pay.status = 'CAPTURED')
       -- commission bookings: the balance is paid to the Pandit directly
       + (select coalesce(sum(b.direct_balance), 0) from public.bookings b
           where b.priest_id = p.id and b.status = 'COMPLETED' and b.commission_amount is not null))::integer as cash,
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

-- Dashboard: platform fee revenue includes the commission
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
    'platform_fee_revenue',  (select coalesce(sum(platform_fee + coalesce(commission_amount, 0)), 0) from public.bookings where status = 'COMPLETED'),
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

-- Reports: commission counts as Yagnika's earning; dakshina reported is what the Pandit earns
create or replace function public.admin_business_report(p_from date, p_to date, p_bucket text default 'day')
returns table (
  period date, bookings_created integer, bookings_completed integer, bookings_cancelled integer,
  dakshina integer, tips integer, platform_fees integer, samagri_sales integer, delivery_fees integer,
  joining_fees integer, discounts integer, refunds integer, collected_online integer, cash_with_pandits integer,
  samagri_orders integer, new_devotees integer, new_pandits integer, yagnika_earnings integer
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_step interval;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 1100 then raise exception 'INVALID_REQUEST'; end if;
  if p_bucket not in ('day', 'week', 'month') then raise exception 'INVALID_REQUEST'; end if;
  v_step := ('1 ' || p_bucket)::interval;

  return query
  with ev as (
    -- d, created, completed, cancelled, dakshina, tips, fees, samagri, delivery, joining, discounts, refunds, online, cash, orders, devotees, pandits
    select (b.created_at at time zone 'Asia/Kolkata')::date as d, 1 c1, 0 c2, 0 c3, 0 dak, 0 tip, 0 fee, 0 sam, 0 del, 0 joi, 0 dis, 0 ref, 0 onl, 0 csh, 0 ord, 0 dev, 0 pan
      from public.bookings b
    union all
    select (b.completed_at at time zone 'Asia/Kolkata')::date, 0, 1, 0, b.dakshina_amount - coalesce(b.commission_amount, 0), b.tip_amount, b.platform_fee + coalesce(b.commission_amount, 0), b.samagri_amount, 0, 0, b.discount_amount, 0, 0, 0, 0, 0, 0
      from public.bookings b where b.status = 'COMPLETED' and b.completed_at is not null
    union all
    select (b.cancelled_at at time zone 'Asia/Kolkata')::date, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
      from public.bookings b where b.status = 'CANCELLED' and b.cancelled_at is not null
    union all
    select (o.paid_at at time zone 'Asia/Kolkata')::date, 0, 0, 0, 0, 0, 0, o.items_subtotal, o.delivery_fee, 0, o.discount_amount, 0, 0, 0, 1, 0, 0
      from public.samagri_orders o
     where o.fulfilment = 'DELIVERY' and o.payment_status = 'PAID' and o.status <> 'CANCELLED' and o.paid_at is not null
    union all
    select (p.captured_at at time zone 'Asia/Kolkata')::date, 0, 0, 0, 0, 0, 0, 0, 0, p.amount_paise / 100, 0, 0, 0, 0, 0, 0, 0
      from public.payments p where p.purpose = 'PRIEST_ONBOARDING' and p.status = 'CAPTURED' and p.captured_at is not null
    union all
    select (b.refunded_at at time zone 'Asia/Kolkata')::date, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, b.amount_paid, 0, 0, 0, 0, 0
      from public.bookings b where b.refunded_at is not null
    union all
    select (o.refunded_at at time zone 'Asia/Kolkata')::date, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, o.total_amount, 0, 0, 0, 0, 0
      from public.samagri_orders o where o.refunded_at is not null
    union all
    select (p.captured_at at time zone 'Asia/Kolkata')::date, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
           case when p.method = 'RAZORPAY' then p.amount_paise / 100 else 0 end,
           case when p.method = 'CASH' then p.amount_paise / 100 else 0 end, 0, 0, 0
      from public.payments p where p.status in ('CAPTURED', 'REFUNDED') and p.captured_at is not null
    union all
    select (pr.created_at at time zone 'Asia/Kolkata')::date, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
           case when pr.role = 'USER' then 1 else 0 end, case when pr.role = 'PRIEST' then 1 else 0 end
      from public.profiles pr
  ),
  agg as (
    select date_trunc(p_bucket, e.d::timestamp)::date as bucket,
           sum(c1)::integer c1, sum(c2)::integer c2, sum(c3)::integer c3, sum(dak)::integer dak, sum(tip)::integer tip,
           sum(fee)::integer fee, sum(sam)::integer sam, sum(del)::integer del, sum(joi)::integer joi, sum(dis)::integer dis,
           sum(ref)::integer ref, sum(onl)::integer onl, sum(csh)::integer csh, sum(ord)::integer ord,
           sum(dev)::integer dev, sum(pan)::integer pan
      from ev e
     where e.d between p_from and p_to
     group by 1
  ),
  periods as (
    select g::date as bucket
      from generate_series(date_trunc(p_bucket, p_from::timestamp), p_to::timestamp, v_step) g
  )
  select pe.bucket,
         coalesce(a.c1, 0), coalesce(a.c2, 0), coalesce(a.c3, 0), coalesce(a.dak, 0), coalesce(a.tip, 0),
         coalesce(a.fee, 0), coalesce(a.sam, 0), coalesce(a.del, 0), coalesce(a.joi, 0), coalesce(a.dis, 0),
         coalesce(a.ref, 0), coalesce(a.onl, 0), coalesce(a.csh, 0), coalesce(a.ord, 0), coalesce(a.dev, 0), coalesce(a.pan, 0),
         coalesce(a.fee, 0) + coalesce(a.sam, 0) + coalesce(a.del, 0) + coalesce(a.joi, 0) - coalesce(a.dis, 0)
    from periods pe left join agg a on a.bucket = pe.bucket
   order by pe.bucket;
end $$;
create or replace function public.admin_pooja_report(p_from date, p_to date)
returns table (
  pooja_id uuid, slug text, name text, is_active boolean, bookings integer, completed integer, cancelled integer,
  dakshina integer, yagnika_earnings integer, avg_rating numeric, reviews integer
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_from is null or p_to is null or p_to < p_from then raise exception 'INVALID_REQUEST'; end if;
  return query
  select po.id, po.slug, po.name, po.is_active,
         count(b.id) filter (where (b.created_at at time zone 'Asia/Kolkata')::date between p_from and p_to)::integer,
         count(b.id) filter (where b.status = 'COMPLETED' and (b.completed_at at time zone 'Asia/Kolkata')::date between p_from and p_to)::integer,
         count(b.id) filter (where b.status = 'CANCELLED' and (b.cancelled_at at time zone 'Asia/Kolkata')::date between p_from and p_to)::integer,
         coalesce(sum(b.dakshina_amount) filter (where b.status = 'COMPLETED' and (b.completed_at at time zone 'Asia/Kolkata')::date between p_from and p_to), 0)::integer,
         coalesce(sum(b.platform_fee + coalesce(b.commission_amount, 0) + b.samagri_amount - b.discount_amount)
                  filter (where b.status = 'COMPLETED' and (b.completed_at at time zone 'Asia/Kolkata')::date between p_from and p_to), 0)::integer,
         (select round(avg(r.rating)::numeric, 2) from public.reviews r join public.bookings rb on rb.id = r.booking_id
           where rb.pooja_id = po.id and not r.is_hidden and (r.created_at at time zone 'Asia/Kolkata')::date between p_from and p_to),
         (select count(*)::integer from public.reviews r join public.bookings rb on rb.id = r.booking_id
           where rb.pooja_id = po.id and not r.is_hidden and (r.created_at at time zone 'Asia/Kolkata')::date between p_from and p_to)
    from public.poojas po
    left join public.bookings b on b.pooja_id = po.id
   group by po.id
   order by 5 desc, 3;
end $$;
create or replace function public.admin_priest_report(p_from date, p_to date)
returns table (
  priest_id uuid, full_name text, avatar_url text, base_city text, verification_status public.verification_status,
  is_verified_paid boolean, is_available boolean, joined_at timestamptz,
  accepted integer, completed integer, cancelled integer, declined_or_released integer,
  dakshina integer, tips integer, cash_collected integer, paid_out integer, received integer,
  rating_avg numeric, rating_count integer, last_completed_at timestamptz,
  balance integer   -- all-time: positive = Yagnika owes the Pandit
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_from is null or p_to is null or p_to < p_from then raise exception 'INVALID_REQUEST'; end if;
  return query
  select p.id, p.full_name, pr.avatar_url, p.base_city, p.verification_status, p.is_verified_paid, p.is_available, p.created_at,
    (select count(*)::integer from public.bookings b where b.priest_id = p.id and b.accepted_at is not null
       and (b.accepted_at at time zone 'Asia/Kolkata')::date between p_from and p_to),
    (select count(*)::integer from public.bookings b where b.priest_id = p.id and b.status = 'COMPLETED'
       and (b.completed_at at time zone 'Asia/Kolkata')::date between p_from and p_to),
    (select count(*)::integer from public.bookings b where b.priest_id = p.id and b.status = 'CANCELLED'
       and (b.cancelled_at at time zone 'Asia/Kolkata')::date between p_from and p_to),
    (select count(*)::integer from public.booking_declines d where d.priest_id = p.id
       and (d.created_at at time zone 'Asia/Kolkata')::date between p_from and p_to),
    (select coalesce(sum(b.dakshina_amount - coalesce(b.commission_amount, 0)), 0)::integer from public.bookings b where b.priest_id = p.id and b.status = 'COMPLETED'
       and (b.completed_at at time zone 'Asia/Kolkata')::date between p_from and p_to),
    (select coalesce(sum(b.tip_amount), 0)::integer from public.bookings b where b.priest_id = p.id and b.status = 'COMPLETED'
       and (b.completed_at at time zone 'Asia/Kolkata')::date between p_from and p_to),
    (select coalesce(sum(pay.amount_paise), 0)::integer / 100 from public.payments pay join public.bookings b on b.id = pay.booking_id
      where b.priest_id = p.id and pay.method = 'CASH' and pay.status = 'CAPTURED'
        and (pay.captured_at at time zone 'Asia/Kolkata')::date between p_from and p_to),
    (select coalesce(sum(o.amount), 0)::integer from public.priest_payouts o where o.priest_id = p.id and o.direction = 'TO_PRIEST'
       and (o.paid_at at time zone 'Asia/Kolkata')::date between p_from and p_to),
    (select coalesce(sum(o.amount), 0)::integer from public.priest_payouts o where o.priest_id = p.id and o.direction = 'FROM_PRIEST'
       and (o.paid_at at time zone 'Asia/Kolkata')::date between p_from and p_to),
    p.rating_avg, p.rating_count,
    (select max(b.completed_at) from public.bookings b where b.priest_id = p.id and b.status = 'COMPLETED'),
    coalesce((select x.balance from public.priest_balance_rows(p.id) x), 0)
  from public.priests p
  join public.profiles pr on pr.id = p.id
  order by 13 desc, 10 desc, p.full_name;
end $$;

-- Approval / activation needs KYC (masked Aadhaar + payout account + phone)
create or replace function public.admin_review_priest(p_priest_id uuid, p_status public.verification_status, p_notes text default null)
returns public.priests language plpgsql security definer set search_path = public as $$
declare v_row public.priests;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_status::text = 'SUSPENDED' then raise exception 'INVALID_STATUS'; end if;
  -- a suspended Pandit comes back only through admin_set_priest_suspended (which checks blocking)
  if exists (select 1 from public.priests where id = p_priest_id and verification_status::text = 'SUSPENDED') then
    raise exception 'INVALID_STATUS';
  end if;
  if p_status = 'APPROVED' and not public.priest_kyc_complete(p_priest_id) then raise exception 'KYC_REQUIRED'; end if;
  update public.priests
     set verification_status = p_status,
         verification_notes = nullif(trim(coalesce(p_notes, '')), ''),
         verified_at = case when p_status = 'APPROVED' then now() else null end
   where id = p_priest_id returning * into v_row;
  if v_row.id is null then raise exception 'PRIEST_PROFILE_MISSING'; end if;
  perform public.log_admin_action('priest.review', 'priest', p_priest_id::text,
    jsonb_build_object('status', p_status, 'notes', nullif(trim(coalesce(p_notes, '')), '')));
  return v_row;
end $$;
create or replace function public.admin_activate_priest(p_priest_id uuid, p_note text default null)
returns public.priests language plpgsql security definer set search_path = public as $$
declare v_row public.priests; v_waived boolean;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_row from public.priests where id = p_priest_id for update;
  if v_row.id is null then raise exception 'PRIEST_PROFILE_MISSING'; end if;
  if v_row.verification_status::text = 'SUSPENDED' then raise exception 'INVALID_STATUS'; end if;   -- use Reinstate
  if public.is_blocked(p_priest_id) then raise exception 'ACCOUNT_BLOCKED'; end if;
  if not public.priest_kyc_complete(p_priest_id) then raise exception 'KYC_REQUIRED'; end if;
  v_waived := not v_row.is_verified_paid;

  update public.priests
     set verification_status = 'APPROVED',
         verified_at = coalesce(verified_at, now()),
         verification_notes = nullif(trim(coalesce(p_note, '')), ''),
         is_verified_paid = true,
         paid_at = coalesce(paid_at, now()),
         fee_waived = fee_waived or v_waived,
         fee_waived_by = case when v_waived then auth.uid() else fee_waived_by end,
         fee_waived_at = case when v_waived then now() else fee_waived_at end
   where id = p_priest_id returning * into v_row;

  perform public.log_admin_action(case when v_waived then 'priest.activate_waived' else 'priest.activate' end,
    'priest', p_priest_id::text, jsonb_build_object('fee_waived', v_waived, 'note', nullif(trim(coalesce(p_note, '')), '')));
  return v_row;
end $$;

-- Account deletion also removes KYC / bank details
create or replace function public.anonymize_account(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_blockers text[];
begin
  if not exists (select 1 from public.profiles where id = p_user and deleted_at is null) then raise exception 'USER_NOT_FOUND'; end if;
  v_blockers := public.account_deletion_blockers(p_user);
  if cardinality(v_blockers) > 0 then raise exception 'ACCOUNT_DELETE_BLOCKED:%', array_to_string(v_blockers, ','); end if;

  -- personal details
  update public.profiles
     set full_name = 'Deleted user', email = null, phone = null, avatar_url = null,
         is_blocked = true, blocked_reason = 'Account deleted by the user', blocked_at = now(), deleted_at = now()
   where id = p_user;
  delete from public.addresses where user_id = p_user;

  -- exact addresses / contacts on their bookings and orders (amounts and dates stay for accounting)
  update public.booking_private bp
     set contact_name = 'Deleted user', contact_phone = '', address_line = 'Removed (account deleted)', lat = 0, lng = 0
    from public.bookings b
   where b.id = bp.booking_id and b.user_id = p_user;
  update public.bookings set notes = null where user_id = p_user;
  update public.samagri_orders
     set contact_name = 'Deleted user', contact_phone = case when fulfilment = 'DELIVERY' then '' end,
         address_line = case when fulfilment = 'DELIVERY' then 'Removed (account deleted)' end,
         lat = null, lng = null, notes = null
   where user_id = p_user;

  -- chats and reviews they wrote
  update public.messages set body = '[message removed — account deleted]' where sender_id = p_user;
  update public.reviews set reviewer_name = 'Devotee', comment = null where user_id = p_user;

  -- Pandit profile: hidden from devotees, personal fields cleared
  update public.priests
     set full_name = 'Deleted Pandit', phone = '6000000000', gotra = null, vedic_school = null, vedic_qualification = null,
         bio = null, id_proof_path = null, is_available = false,
         verification_status = case when verification_status = 'APPROVED' then 'SUSPENDED'::public.verification_status else verification_status end,
         verification_notes = 'Account deleted by the Pandit'
   where id = p_user;

  delete from public.offer_redemptions where user_id = p_user and released_at is not null;
  delete from public.priest_kyc where priest_id = p_user;
  delete from public.booking_live_locations where priest_id = p_user;

  insert into public.admin_audit_log (admin_id, action, entity, entity_id, details)
  values (null, 'user.self_delete', 'user', p_user::text, '{}'::jsonb);
end $$;

-- -------------------------------------------------------------------------------------
-- RLS, grants, realtime
-- -------------------------------------------------------------------------------------
alter table public.priest_kyc enable row level security;
alter table public.booking_live_locations enable row level security;

create policy priest_kyc_select on public.priest_kyc for select to authenticated
  using (priest_id = auth.uid() or public.is_admin());

create policy live_location_select on public.booking_live_locations for select to authenticated
  using (
    priest_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = auth.uid() and b.status = 'PRIEST_EN_ROUTE')
  );

grant select on public.priest_kyc, public.booking_live_locations to authenticated;
grant all on public.priest_kyc, public.booking_live_locations to service_role;

revoke execute on function public.priest_kyc_complete(uuid) from public, anon, authenticated;
revoke execute on function public.upsert_my_priest_kyc(text, text, text, text, text, text, text) from anon;
revoke execute on function public.update_my_live_location(uuid, double precision, double precision, real, real, real) from anon;
revoke execute on function public.nearby_leads() from anon;

alter publication supabase_realtime add table public.booking_live_locations;


-- Offer preview uses the same online amount as create_booking
create or replace function public.preview_booking_offer(
  p_pooja_id uuid, p_samagri_option public.samagri_option, p_samagri_items jsonb default null, p_coupon_code text default null
) returns json language plpgsql security definer set search_path = public as $$
declare v_pooja public.poojas; v_settings public.platform_settings; v_cart jsonb; v_samagri integer := 0; v_order integer; v_commission integer; v_full integer;
        v_res record; v_offer public.offers;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_pooja from public.poojas where id = p_pooja_id and is_active;
  if v_pooja.id is null then raise exception 'POOJA_NOT_FOUND'; end if;
  if p_samagri_option = 'KIT' then
    v_cart := coalesce(p_samagri_items, public.pooja_default_cart(v_pooja.id));
    if jsonb_array_length(v_cart) > 0 then
      select coalesce(sum(line_total), 0) into v_samagri from public.price_samagri_cart(v_cart);
    else
      v_cart := null; v_samagri := v_pooja.samagri_kit_price;
    end if;
  end if;
  select * into v_settings from public.platform_settings where id = 1;
  -- same amounts as create_booking (commission model): offers apply to Yagnika's online part only
  v_commission := ceil(v_pooja.base_dakshina * v_settings.commission_percent / 100.0)::integer;
  v_order := v_commission + v_samagri + v_settings.platform_fee;
  v_full := v_pooja.base_dakshina + v_samagri + v_settings.platform_fee;

  select * into v_res from public.resolve_offer(auth.uid(), 'BOOKING', v_pooja.id, v_order, v_cart, p_coupon_code);
  if v_res.offer_id is null then
    return json_build_object('offer_id', null, 'discount', 0, 'order_amount', v_order, 'pay_now', v_order, 'total', v_full);
  end if;
  select * into v_offer from public.offers where id = v_res.offer_id;
  return json_build_object('offer_id', v_offer.id, 'code', v_offer.code, 'title', v_offer.title,
    'description', v_offer.description, 'translations', v_offer.translations, 'auto_applied', p_coupon_code is null or trim(p_coupon_code) = '',
    'discount', least(v_res.discount, v_order), 'order_amount', v_order, 'pay_now', v_order - least(v_res.discount, v_order), 'total', v_full - least(v_res.discount, v_order));
end $$;
