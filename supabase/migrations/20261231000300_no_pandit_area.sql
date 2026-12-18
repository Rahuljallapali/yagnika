-- =====================================================================================
-- No Pandit serves the address: no booking, no payment — the devotee can ask to be told instead.
--
-- * pandit_coverage(): how many active Pandits serve a place for a pooja (their area and pooja list;
--   a Pandit's temporary "not available" switch is ignored — he still serves the area).
-- * create_booking refuses Auto-assign with NO_PANDIT_NEARBY when that is 0 (the booking forms
--   check first and offer "Notify me"). The rest of create_booking is identical to
--   20261231000000_pandit_pooja_choice.sql.
-- * pandit_waitlist: "notify me" requests. The booking-sweeper tells the devotee once a Pandit
--   serves their place for that pooja (sweep_pandit_waitlist). Admins see the list (where demand is).
-- =====================================================================================

create or replace function public.pandit_coverage(p_lat double precision, p_lng double precision, p_pooja_slug text)
returns integer language sql stable security definer set search_path = public, extensions as $$
  select count(*)::integer
  from public.priests p
  join public.profiles pf on pf.id = p.id and not pf.is_blocked
  where p.is_verified_paid and p.verification_status = 'APPROVED'
    and st_dwithin(p.base_location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography, p.service_radius_km * 1000.0)
    and (p_pooja_slug is null or cardinality(p.specializations) = 0 or p_pooja_slug = any (p.specializations));
$$;
grant execute on function public.pandit_coverage(double precision, double precision, text) to anon, authenticated;

create table public.pandit_waitlist (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  pooja_id     uuid not null references public.poojas (id) on delete cascade,
  lat          double precision not null,
  lng          double precision not null,
  locality     text,
  city         text,
  pincode      text,
  created_at   timestamptz not null default now(),
  notified_at  timestamptz
);
create unique index pandit_waitlist_open_uq on public.pandit_waitlist (user_id, pooja_id, coalesce(pincode, '')) where notified_at is null;
alter table public.pandit_waitlist enable row level security;
create policy pandit_waitlist_read on public.pandit_waitlist for select to authenticated using (user_id = auth.uid() or public.is_admin());
grant select on public.pandit_waitlist to authenticated;

create or replace function public.join_pandit_waitlist(
  p_pooja_id uuid, p_lat double precision, p_lng double precision, p_locality text, p_city text, p_pincode text
) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'INVALID_LOCATION'; end if;
  if not exists (select 1 from public.poojas where id = p_pooja_id and is_active) then raise exception 'POOJA_NOT_FOUND'; end if;
  insert into public.pandit_waitlist (user_id, pooja_id, lat, lng, locality, city, pincode)
  values (auth.uid(), p_pooja_id, p_lat, p_lng, left(nullif(trim(p_locality), ''), 120), left(nullif(trim(p_city), ''), 80), left(nullif(trim(p_pincode), ''), 6))
  on conflict (user_id, pooja_id, coalesce(pincode, '')) where notified_at is null do nothing;
end $$;
revoke execute on function public.join_pandit_waitlist(uuid, double precision, double precision, text, text, text) from public, anon;
grant execute on function public.join_pandit_waitlist(uuid, double precision, double precision, text, text, text) to authenticated;

-- Service role (booking-sweeper): tell waiting devotees once a Pandit serves their place.
create or replace function public.sweep_pandit_waitlist()
returns integer language plpgsql security definer set search_path = public as $$
declare v_w record; v_n integer := 0;
begin
  for v_w in
    select w.id, w.user_id, w.pooja_id, w.lat, w.lng, po.slug, po.name, po.translations from public.pandit_waitlist w
    join public.poojas po on po.id = w.pooja_id and po.is_active
    where w.notified_at is null and w.created_at > now() - interval '180 days'
    order by w.created_at limit 200
  loop
    if public.pandit_coverage(v_w.lat, v_w.lng, v_w.slug) > 0 then
      update public.pandit_waitlist set notified_at = now() where id = v_w.id;
      perform public.queue_notification('PANDIT_AVAILABLE', v_w.pooja_id, v_w.user_id, jsonb_build_object('slug', v_w.slug, 'name', v_w.name, 'translations', v_w.translations));
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;
revoke execute on function public.sweep_pandit_waitlist() from public, anon, authenticated;
grant execute on function public.sweep_pandit_waitlist() to service_role;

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
     or p_scheduled_start > now() + interval '365 days' then raise exception 'INVALID_SCHEDULE'; end if;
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
        and (cardinality(p.specializations) = 0 or v_pooja.slug = any (p.specializations))
    ) then
      raise exception 'PRIEST_UNAVAILABLE';
    end if;
  end if;
  -- Auto-assign: refuse (before any payment) when no Pandit serves this address for this pooja.
  if p_assignment_mode = 'AUTO' and public.pandit_coverage(p_lat, p_lng, v_pooja.slug) = 0 then
    raise exception 'NO_PANDIT_NEARBY';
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
  -- commission (% of dakshina) + Samagri kit + platform fee - offer discount. The rest of the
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
