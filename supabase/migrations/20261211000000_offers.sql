-- =====================================================================================
-- Offers & discount coupons
--
--  * Admin creates offers: a code (or "apply automatically"), % or flat ₹ off with an optional cap,
--    scope (pooja bookings / Samagri orders / both), optional poojas and Samagri items, minimum order,
--    first-order-only, start / end dates, total and per-devotee usage limits, public or hidden.
--  * Devotees enter a code at checkout, or the best automatic offer is applied for them.
--  * Yagnika always bears the discount: a booking's dakshina_amount is unchanged, so the Pandit's
--    earnings (and payouts) are unaffected — only the total the devotee pays goes down.
--  * Every use is recorded in offer_redemptions; cancelling the booking / order gives the use back.
-- =====================================================================================

create type public.offer_scope as enum ('ANY', 'BOOKING', 'SAMAGRI');
create type public.offer_discount_type as enum ('PERCENT', 'FLAT');

create table public.offers (
  id                uuid primary key default gen_random_uuid(),
  code              text unique check (code is null or code ~ '^[A-Z0-9][A-Z0-9_-]{2,23}$'),
  title             text not null check (char_length(title) between 2 and 80),
  description       text check (description is null or char_length(description) <= 300),
  translations      jsonb not null default '{}'::jsonb check (jsonb_typeof(translations) = 'object'),  -- {"te": {"title","description"}, "hi": {...}}
  discount_type     public.offer_discount_type not null,
  discount_value    integer not null check (discount_value > 0),
  max_discount      integer check (max_discount is null or max_discount > 0),        -- cap for % offers (₹)
  scope             public.offer_scope not null default 'ANY',
  pooja_ids         uuid[] not null default '{}',     -- empty = every pooja
  item_ids          uuid[] not null default '{}',     -- empty = whole order; else only these Samagri items' lines
  min_order_amount  integer not null default 0 check (min_order_amount >= 0),
  first_order_only  boolean not null default false,
  auto_apply        boolean not null default false,  -- applied without a code when it is the best offer
  is_public         boolean not null default true,   -- listed on the site ("Offers for you")
  is_active         boolean not null default true,
  starts_at         timestamptz,
  ends_at           timestamptz,
  usage_limit       integer check (usage_limit is null or usage_limit > 0),           -- total uses
  per_user_limit    integer not null default 1 check (per_user_limit between 1 and 100),
  created_by        uuid references public.profiles (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (discount_type <> 'PERCENT' or discount_value <= 100),
  check (ends_at is null or starts_at is null or ends_at > starts_at),
  check (code is not null or auto_apply)             -- an offer without a code must apply automatically
);
create index offers_active_idx on public.offers (is_active, scope);
create trigger offers_touch before update on public.offers for each row execute function public.touch_updated_at();

-- Normalise codes (upper-case, trimmed) and stamp the creator.
create or replace function public.offers_normalise()
returns trigger language plpgsql set search_path = public as $$
begin
  new.code := nullif(upper(trim(coalesce(new.code, ''))), '');
  new.title := trim(new.title);
  new.description := nullif(trim(coalesce(new.description, '')), '');
  if tg_op = 'INSERT' then new.created_by := coalesce(new.created_by, auth.uid()); end if;
  return new;
end $$;
create trigger offers_normalise before insert or update on public.offers for each row execute function public.offers_normalise();

-- Offer edits are audited.
create or replace function public.offers_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.log_admin_action(
    'offer.' || lower(tg_op), 'offer', coalesce(new.id, old.id)::text,
    jsonb_build_object('code', coalesce(new.code, old.code), 'title', coalesce(new.title, old.title),
                       'is_active', case when tg_op = 'DELETE' then null else new.is_active end));
  return null;
end $$;
create trigger offers_audit after insert or update or delete on public.offers for each row execute function public.offers_audit();

create table public.offer_redemptions (
  id                uuid primary key default gen_random_uuid(),
  offer_id          uuid not null references public.offers (id) on delete cascade,
  user_id           uuid not null references public.profiles (id) on delete cascade,
  booking_id        uuid references public.bookings (id) on delete cascade,
  samagri_order_id  uuid references public.samagri_orders (id) on delete cascade,
  discount_amount   integer not null check (discount_amount > 0),
  released_at       timestamptz,     -- set when the booking / order is cancelled (the use is given back)
  created_at        timestamptz not null default now(),
  check (booking_id is not null or samagri_order_id is not null)
);
create index offer_redemptions_offer_idx on public.offer_redemptions (offer_id) where released_at is null;
create index offer_redemptions_user_idx on public.offer_redemptions (user_id, offer_id);

alter table public.bookings
  add column discount_amount integer not null default 0 check (discount_amount >= 0),
  add column coupon_code     text,
  add column offer_id        uuid references public.offers (id) on delete set null;

alter table public.samagri_orders
  add column offer_id uuid references public.offers (id) on delete set null;

-- -------------------------------------------------------------------------------------
-- Evaluation
-- -------------------------------------------------------------------------------------
-- Uses that still count: not released, and not a delivery order abandoned at payment for 2+ hours.
create or replace function public.offer_uses(p_offer_id uuid, p_user uuid default null)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer
  from public.offer_redemptions r
  left join public.samagri_orders o on o.id = r.samagri_order_id
  where r.offer_id = p_offer_id and r.released_at is null
    and (p_user is null or r.user_id = p_user)
    and not (o.id is not null and o.status = 'PENDING_PAYMENT' and o.created_at < now() - interval '2 hours');
$$;

-- Discount (₹) this offer gives, or raises an OFFER_* code (p_raise) / returns 0 (not p_raise).
--   p_order_amount : booking total before discount, or Samagri items subtotal
--   p_cart         : Samagri cart [{item_id, qty}] (null if none) — used for item-specific offers
create or replace function public.offer_discount(
  p_offer public.offers, p_user uuid, p_context public.offer_scope, p_pooja_id uuid,
  p_order_amount integer, p_cart jsonb, p_raise boolean
) returns integer language plpgsql security definer set search_path = public as $$
declare v_err text; v_eligible integer; v_discount integer;
begin
  if not p_offer.is_active
     or (p_offer.starts_at is not null and p_offer.starts_at > now())
     or (p_offer.ends_at is not null and p_offer.ends_at <= now()) then
    v_err := 'OFFER_EXPIRED';
  elsif p_offer.scope <> 'ANY' and p_offer.scope <> p_context then
    v_err := 'OFFER_NOT_APPLICABLE';
  elsif cardinality(p_offer.pooja_ids) > 0 and (p_pooja_id is null or not (p_pooja_id = any (p_offer.pooja_ids))) then
    v_err := 'OFFER_NOT_APPLICABLE';
  elsif coalesce(p_order_amount, 0) < p_offer.min_order_amount then
    v_err := 'OFFER_MIN_ORDER';
  elsif p_offer.usage_limit is not null and public.offer_uses(p_offer.id) >= p_offer.usage_limit then
    v_err := 'OFFER_LIMIT_REACHED';
  elsif p_user is not null and public.offer_uses(p_offer.id, p_user) >= p_offer.per_user_limit then
    v_err := 'OFFER_ALREADY_USED';
  elsif p_offer.first_order_only and p_user is not null and (
          exists (select 1 from public.bookings b where b.user_id = p_user and b.status <> 'CANCELLED')
       or exists (select 1 from public.samagri_orders o where o.user_id = p_user and o.fulfilment = 'DELIVERY'
                    and o.status not in ('CANCELLED', 'PENDING_PAYMENT'))) then
    v_err := 'OFFER_FIRST_ORDER_ONLY';
  end if;

  if v_err is null then
    if cardinality(p_offer.item_ids) = 0 then
      v_eligible := coalesce(p_order_amount, 0);
    elsif p_cart is null or jsonb_array_length(p_cart) = 0 then
      v_eligible := 0;
    else
      select coalesce(sum(c.line_total), 0) into v_eligible
      from public.price_samagri_cart(p_cart) c where c.samagri_item_id = any (p_offer.item_ids);
    end if;

    v_discount := case when p_offer.discount_type = 'PERCENT'
                       then floor(v_eligible * p_offer.discount_value / 100.0)::integer
                       else p_offer.discount_value end;
    if p_offer.max_discount is not null then v_discount := least(v_discount, p_offer.max_discount); end if;
    v_discount := greatest(0, least(v_discount, v_eligible, coalesce(p_order_amount, 0)));
    if v_discount <= 0 then v_err := 'OFFER_NOT_APPLICABLE'; end if;
  end if;

  if v_err is not null then
    if p_raise then raise exception '%', v_err; end if;
    return 0;
  end if;
  return v_discount;
end $$;

-- Picks the offer for an order: the typed code (errors are raised), else the best automatic offer.
create or replace function public.resolve_offer(
  p_user uuid, p_context public.offer_scope, p_pooja_id uuid, p_order_amount integer, p_cart jsonb, p_code text
) returns table (offer_id uuid, code text, discount integer)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare v_code text := nullif(upper(trim(coalesce(p_code, ''))), ''); v_offer public.offers; v_best uuid; v_best_d integer := 0; v_d integer;
begin
  if v_code is not null then
    -- lock the offer so concurrent checkouts can't exceed its usage limit
    select * into v_offer from public.offers o where o.code = v_code for update;
    if v_offer.id is null then raise exception 'OFFER_NOT_FOUND'; end if;
    v_d := public.offer_discount(v_offer, p_user, p_context, p_pooja_id, p_order_amount, p_cart, true);
    return query select v_offer.id, v_offer.code, v_d;
    return;
  end if;

  for v_offer in
    select * from public.offers o
    where o.auto_apply and o.is_active and (o.scope = 'ANY' or o.scope = p_context)
    order by o.created_at
  loop
    v_d := public.offer_discount(v_offer, p_user, p_context, p_pooja_id, p_order_amount, p_cart, false);
    if v_d > v_best_d then v_best := v_offer.id; v_best_d := v_d; end if;
  end loop;

  if v_best is not null then
    perform 1 from public.offers o where o.id = v_best for update;
    return query select o.id, o.code, v_best_d from public.offers o where o.id = v_best;
  end if;
end $$;

-- -------------------------------------------------------------------------------------
-- Devotee: previews (what the checkout shows before placing the order)
-- -------------------------------------------------------------------------------------
create or replace function public.preview_booking_offer(
  p_pooja_id uuid, p_samagri_option public.samagri_option, p_samagri_items jsonb default null, p_coupon_code text default null
) returns json language plpgsql security definer set search_path = public as $$
declare v_pooja public.poojas; v_settings public.platform_settings; v_cart jsonb; v_samagri integer := 0; v_order integer;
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
  v_order := v_pooja.base_dakshina + v_samagri + v_settings.platform_fee;

  select * into v_res from public.resolve_offer(auth.uid(), 'BOOKING', v_pooja.id, v_order, v_cart, p_coupon_code);
  if v_res.offer_id is null then
    return json_build_object('offer_id', null, 'discount', 0, 'order_amount', v_order, 'total', v_order);
  end if;
  select * into v_offer from public.offers where id = v_res.offer_id;
  return json_build_object('offer_id', v_offer.id, 'code', v_offer.code, 'title', v_offer.title,
    'description', v_offer.description, 'translations', v_offer.translations, 'auto_applied', p_coupon_code is null or trim(p_coupon_code) = '',
    'discount', v_res.discount, 'order_amount', v_order, 'total', v_order - v_res.discount);
end $$;

create or replace function public.preview_samagri_offer(p_items jsonb, p_pooja_id uuid default null, p_coupon_code text default null)
returns json language plpgsql security definer set search_path = public as $$
declare v_subtotal integer; v_res record; v_offer public.offers;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select coalesce(sum(line_total), 0) into v_subtotal from public.price_samagri_cart(p_items);
  select * into v_res from public.resolve_offer(auth.uid(), 'SAMAGRI', p_pooja_id, v_subtotal, p_items, p_coupon_code);
  if v_res.offer_id is null then
    return json_build_object('offer_id', null, 'discount', 0, 'order_amount', v_subtotal);
  end if;
  select * into v_offer from public.offers where id = v_res.offer_id;
  return json_build_object('offer_id', v_offer.id, 'code', v_offer.code, 'title', v_offer.title,
    'description', v_offer.description, 'translations', v_offer.translations, 'auto_applied', p_coupon_code is null or trim(p_coupon_code) = '',
    'discount', v_res.discount, 'order_amount', v_subtotal);
end $$;

-- -------------------------------------------------------------------------------------
-- Orders now carry the discount
-- -------------------------------------------------------------------------------------
drop function public.insert_samagri_order(uuid, jsonb, public.samagri_fulfilment, uuid, uuid, text, text, text, text, text, text,
  double precision, double precision, text);

create function public.insert_samagri_order(
  p_user uuid, p_items jsonb, p_fulfilment public.samagri_fulfilment, p_pooja_id uuid, p_booking_id uuid,
  p_contact_name text, p_contact_phone text, p_address_line text, p_locality text, p_city text, p_pincode text,
  p_lat double precision, p_lng double precision, p_notes text,
  p_discount integer default 0, p_offer_id uuid default null, p_coupon_code text default null
) returns public.samagri_orders language plpgsql security definer set search_path = public, extensions as $$
declare
  v_settings public.platform_settings;
  v_subtotal integer;
  v_delivery integer := 0;
  v_discount integer;
  v_total integer;
  v_free boolean;
  v_order public.samagri_orders;
begin
  select coalesce(sum(c.line_total), 0) into v_subtotal from public.price_samagri_cart(p_items) c;

  if p_fulfilment = 'DELIVERY' then
    select * into v_settings from public.platform_settings where id = 1;
    v_delivery := case when v_subtotal >= v_settings.free_delivery_min then 0 else v_settings.delivery_fee end;
  end if;
  v_discount := greatest(0, least(coalesce(p_discount, 0), v_subtotal));
  v_total := v_subtotal + v_delivery - v_discount;
  v_free := p_fulfilment = 'DELIVERY' and v_total = 0;   -- fully covered by an offer: nothing to pay

  insert into public.samagri_orders (
    order_code, user_id, booking_id, pooja_id, fulfilment, status, items_subtotal, delivery_fee,
    discount_amount, coupon_code, offer_id, total_amount, payment_status, paid_at,
    contact_name, contact_phone, address_line, locality, city, pincode, lat, lng, notes
  ) values (
    'YS-' || upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 8)),
    p_user, p_booking_id, p_pooja_id, p_fulfilment,
    case when p_fulfilment = 'DELIVERY' and not v_free then 'PENDING_PAYMENT'::public.samagri_order_status else 'PLACED'::public.samagri_order_status end,
    v_subtotal, v_delivery, v_discount, case when v_discount > 0 then p_coupon_code end,
    case when v_discount > 0 then p_offer_id end, v_total,
    case when v_free then 'PAID'::public.booking_payment_status else 'UNPAID'::public.booking_payment_status end,
    case when v_free then now() end,
    p_contact_name, p_contact_phone, p_address_line, p_locality, p_city, p_pincode, p_lat, p_lng,
    nullif(left(trim(coalesce(p_notes, '')), 500), '')
  ) returning * into v_order;

  insert into public.samagri_order_items (order_id, samagri_item_id, item_name, pack_label, unit_price, qty, line_total)
  select v_order.id, c.samagri_item_id, c.item_name, c.pack_label, c.unit_price, c.qty, c.line_total
  from public.price_samagri_cart(p_items) c;

  if v_discount > 0 and p_offer_id is not null then
    insert into public.offer_redemptions (offer_id, user_id, samagri_order_id, discount_amount)
    values (p_offer_id, p_user, v_order.id, v_discount);
  end if;

  return v_order;
end $$;

drop function public.create_samagri_order(jsonb, uuid, text, text, text, text, text, text, double precision, double precision, text);

create function public.create_samagri_order(
  p_items          jsonb,
  p_pooja_id       uuid,
  p_contact_name   text,
  p_contact_phone  text,
  p_address_line   text,
  p_locality       text,
  p_city           text,
  p_pincode        text,
  p_lat            double precision default null,
  p_lng            double precision default null,
  p_notes          text default null,
  p_coupon_code    text default null      -- null = apply the best automatic offer, if any
) returns public.samagri_orders language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_phone text := right(regexp_replace(coalesce(p_contact_phone, ''), '\D', '', 'g'), 10);
  v_subtotal integer;
  v_res record;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if coalesce(public.my_role()::text, '') not in ('USER', 'ADMIN') then raise exception 'NOT_A_DEVOTEE'; end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then raise exception 'INVALID_PHONE'; end if;
  if coalesce(p_pincode, '') !~ '^[1-9][0-9]{5}$' then raise exception 'INVALID_PINCODE'; end if;
  if char_length(trim(coalesce(p_address_line, ''))) < 5 or char_length(trim(coalesce(p_contact_name, ''))) < 2
     or char_length(trim(coalesce(p_locality, ''))) < 2 or char_length(trim(coalesce(p_city, ''))) < 2 then
    raise exception 'INVALID_ADDRESS';
  end if;
  if (p_lat is null) <> (p_lng is null) or (p_lat is not null and (p_lat not between -90 and 90 or p_lng not between -180 and 180)) then
    raise exception 'INVALID_LOCATION';
  end if;
  if p_pooja_id is not null and not exists (select 1 from public.poojas where id = p_pooja_id) then raise exception 'POOJA_NOT_FOUND'; end if;

  select coalesce(sum(line_total), 0) into v_subtotal from public.price_samagri_cart(p_items);
  select * into v_res from public.resolve_offer(v_uid, 'SAMAGRI', p_pooja_id, v_subtotal, p_items, p_coupon_code);

  return public.insert_samagri_order(
    v_uid, p_items, 'DELIVERY', p_pooja_id, null,
    trim(p_contact_name), v_phone, trim(p_address_line), trim(p_locality), trim(p_city), trim(p_pincode),
    p_lat, p_lng, p_notes, coalesce(v_res.discount, 0), v_res.offer_id, v_res.code);
end $$;

drop function public.create_booking(uuid, timestamptz, text, public.samagri_option, public.payment_option, public.assignment_mode,
  uuid, text, text, text, text, text, text, double precision, double precision, text, jsonb);

create function public.create_booking(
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

  -- Server-side pricing (mirrors packages/shared/src/pricing.ts). The discount comes off the total;
  -- dakshina_amount stays whole, so the Pandit's earnings are never reduced by an offer.
  select * into v_settings from public.platform_settings where id = 1;
  v_order_amount := v_pooja.base_dakshina + v_samagri + v_settings.platform_fee;
  select * into v_res from public.resolve_offer(v_uid, 'BOOKING', v_pooja.id, v_order_amount, v_cart, p_coupon_code);
  v_discount := coalesce(v_res.discount, 0);
  v_total := v_order_amount - v_discount;
  v_advance := case when p_payment_option = 'ADVANCE' and v_total > 0
                    then least(v_total, greatest(v_settings.min_advance, ceil(v_total * v_settings.advance_percent / 100.0)::integer))
                    else 0 end;

  insert into public.bookings (
    booking_code, user_id, pooja_id, requested_priest_id, requested_at, assignment_mode, scheduled_start, scheduled_end,
    muhurat_label, samagri_option, dakshina_amount, samagri_amount, platform_fee, discount_amount, coupon_code, offer_id,
    total_amount, payment_option, advance_amount, payment_status, locality, city, pincode, notes
  ) values (
    'YG-' || upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 8)),
    v_uid, v_pooja.id, case when p_assignment_mode = 'MANUAL' then p_priest_id end,
    case when p_assignment_mode = 'MANUAL' then now() end, p_assignment_mode,
    -- variable-length poojas reserve the Pandit for the longest duration (duration_max_minutes, added in the next migration)
    p_scheduled_start, p_scheduled_start + make_interval(mins => coalesce(v_pooja.duration_max_minutes, v_pooja.duration_minutes)),
    left(trim(coalesce(p_muhurat_label, '')), 120), p_samagri_option, v_pooja.base_dakshina, v_samagri,
    v_settings.platform_fee, v_discount, case when v_discount > 0 then v_res.code end,
    case when v_discount > 0 then v_res.offer_id end, v_total, p_payment_option, v_advance,
    case when v_total = 0 then 'PAID'::public.booking_payment_status else 'UNPAID'::public.booking_payment_status end,
    trim(p_locality), trim(p_city), trim(p_pincode), nullif(left(trim(coalesce(p_notes, '')), 1000), '')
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

-- Cancelling gives the use back.
create or replace function public.release_offer_redemption()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'CANCELLED' and old.status is distinct from 'CANCELLED' then
    if tg_table_name = 'bookings' then
      update public.offer_redemptions set released_at = now() where booking_id = new.id and released_at is null;
    else
      update public.offer_redemptions set released_at = now() where samagri_order_id = new.id and released_at is null;
    end if;
  end if;
  return null;
end $$;
create trigger bookings_release_offer after update of status on public.bookings
  for each row execute function public.release_offer_redemption();
create trigger samagri_orders_release_offer after update of status on public.samagri_orders
  for each row execute function public.release_offer_redemption();

-- -------------------------------------------------------------------------------------
-- Admin
-- -------------------------------------------------------------------------------------
create or replace function public.admin_offer_stats()
returns table (offer_id uuid, uses integer, released integer, devotees integer, discount_total integer, last_used_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  return query
  select o.id,
         public.offer_uses(o.id),
         (select count(*)::integer from public.offer_redemptions r where r.offer_id = o.id and r.released_at is not null),
         (select count(distinct r.user_id)::integer from public.offer_redemptions r where r.offer_id = o.id and r.released_at is null),
         (select coalesce(sum(r.discount_amount), 0)::integer from public.offer_redemptions r where r.offer_id = o.id and r.released_at is null),
         (select max(r.created_at) from public.offer_redemptions r where r.offer_id = o.id)
  from public.offers o;
end $$;

-- -------------------------------------------------------------------------------------
-- RLS, grants
-- -------------------------------------------------------------------------------------
alter table public.offers enable row level security;
alter table public.offer_redemptions enable row level security;

-- Public offers that are live can be listed by anyone; hidden codes only work when typed.
create policy offers_read on public.offers for select to anon, authenticated
  using (public.is_admin() or (is_active and is_public and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())));
create policy offers_admin on public.offers for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy offer_redemptions_select on public.offer_redemptions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

grant select on public.offers to anon, authenticated;
grant insert, update, delete on public.offers to authenticated;
grant select on public.offer_redemptions to authenticated;
grant all on public.offers, public.offer_redemptions to service_role;

revoke execute on function public.offer_uses(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.offer_discount(public.offers, uuid, public.offer_scope, uuid, integer, jsonb, boolean) from public, anon, authenticated;
revoke execute on function public.resolve_offer(uuid, public.offer_scope, uuid, integer, jsonb, text) from public, anon, authenticated;
revoke execute on function public.insert_samagri_order(uuid, jsonb, public.samagri_fulfilment, uuid, uuid, text, text, text, text, text, text,
  double precision, double precision, text, integer, uuid, text) from public, anon, authenticated;

revoke execute on function public.preview_booking_offer(uuid, public.samagri_option, jsonb, text) from anon;
revoke execute on function public.preview_samagri_offer(jsonb, uuid, text) from anon;
revoke execute on function public.admin_offer_stats() from anon;
revoke execute on function public.create_booking(uuid, timestamptz, text, public.samagri_option, public.payment_option, public.assignment_mode,
  uuid, text, text, text, text, text, text, double precision, double precision, text, jsonb, text) from anon;
revoke execute on function public.create_samagri_order(jsonb, uuid, text, text, text, text, text, text, double precision, double precision, text, text) from anon;
