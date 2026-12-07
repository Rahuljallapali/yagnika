-- =====================================================================================
-- Samagri shop
--  * Priced, stock-controlled samagri items with a sellable pack size
--  * Per-pooja default quantities → a customisable cart (tick/untick, change qty, add extras)
--  * Orders fulfilled two ways:
--      WITH_PRIEST — attached to a pooja booking; the Pandit brings the items; paid with the booking
--      DELIVERY    — standalone order delivered to the devotee's address; paid online up front
--  * coupon_code / discount_amount reserved for the upcoming offers feature
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Catalog pricing
-- -------------------------------------------------------------------------------------
alter table public.samagri_items
  add column price        integer not null default 0 check (price >= 0),          -- ₹ per pack
  add column pack_label   text    not null default '1 pack',                     -- what one unit is, e.g. "100 g pack"
  add column is_available boolean not null default true,
  add column sort_order   integer not null default 0;

alter table public.pooja_samagri_map
  add column default_qty integer not null default 1 check (default_qty between 1 and 99);  -- packs needed for this pooja

alter table public.platform_settings
  add column delivery_fee      integer not null default 49  check (delivery_fee >= 0),
  add column free_delivery_min integer not null default 999 check (free_delivery_min >= 0);

-- poojas.samagri_kit_price becomes DERIVED: the price of the pooja's default (non-optional, available)
-- items. It is kept as a column so existing clients and the price quote keep working unchanged.
create or replace function public.refresh_pooja_kit_price(p_pooja_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.poojas p
     set samagri_kit_price = coalesce((
           select sum(s.price * m.default_qty)
           from public.pooja_samagri_map m
           join public.samagri_items s on s.id = m.samagri_item_id
           where m.pooja_id = p.id and not m.is_optional and s.is_available and s.price > 0
         ), 0)
   where p.id = p_pooja_id
     -- leave the legacy fixed price in place until items are priced
     and exists (select 1 from public.pooja_samagri_map m join public.samagri_items s on s.id = m.samagri_item_id
                 where m.pooja_id = p.id and s.price > 0);
$$;

create or replace function public.on_samagri_map_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then perform public.refresh_pooja_kit_price(old.pooja_id); end if;
  if tg_op in ('INSERT', 'UPDATE') then perform public.refresh_pooja_kit_price(new.pooja_id); end if;
  return null;
end $$;
create trigger pooja_samagri_map_kit_price after insert or update or delete on public.pooja_samagri_map
  for each row execute function public.on_samagri_map_change();

create or replace function public.on_samagri_item_price_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_pooja uuid;
begin
  for v_pooja in select pooja_id from public.pooja_samagri_map where samagri_item_id = new.id loop
    perform public.refresh_pooja_kit_price(v_pooja);
  end loop;
  return null;
end $$;
create trigger samagri_items_kit_price after update of price, is_available on public.samagri_items
  for each row execute function public.on_samagri_item_price_change();

-- -------------------------------------------------------------------------------------
-- Orders
-- -------------------------------------------------------------------------------------
create type public.samagri_fulfilment as enum ('WITH_PRIEST', 'DELIVERY');
create type public.samagri_order_status as enum ('PENDING_PAYMENT', 'PLACED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED');

create table public.samagri_orders (
  id               uuid primary key default gen_random_uuid(),
  order_code       text not null unique,
  user_id          uuid not null references public.profiles (id) on delete restrict,
  booking_id       uuid unique references public.bookings (id) on delete set null,
  pooja_id         uuid references public.poojas (id) on delete set null,
  fulfilment       public.samagri_fulfilment not null,
  status           public.samagri_order_status not null,
  items_subtotal   integer not null check (items_subtotal >= 0),
  delivery_fee     integer not null default 0 check (delivery_fee >= 0),
  discount_amount  integer not null default 0 check (discount_amount >= 0),   -- offers (future)
  coupon_code      text,                                                       -- offers (future)
  total_amount     integer not null check (total_amount >= 0),
  payment_status   public.booking_payment_status not null default 'UNPAID',   -- UNPAID | PAID (DELIVERY orders)
  contact_name     text,
  contact_phone    text,
  address_line     text,
  locality         text,
  city             text,
  pincode          text,
  lat              double precision,
  lng              double precision,
  notes            text,
  paid_at          timestamptz,
  packed_at        timestamptz,
  shipped_at       timestamptz,
  delivered_at     timestamptz,
  cancelled_at     timestamptz,
  cancel_reason    text,
  refunded_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (fulfilment = 'WITH_PRIEST' or (contact_phone is not null and address_line is not null and pincode is not null))
);
create index samagri_orders_user_idx on public.samagri_orders (user_id, created_at desc);
create index samagri_orders_status_idx on public.samagri_orders (fulfilment, status, created_at desc);
create trigger samagri_orders_touch before update on public.samagri_orders for each row execute function public.touch_updated_at();

create table public.samagri_order_items (
  order_id         uuid not null references public.samagri_orders (id) on delete cascade,
  samagri_item_id  uuid not null references public.samagri_items (id) on delete restrict,
  item_name        text not null,     -- snapshot at purchase time
  pack_label       text not null,
  unit_price       integer not null check (unit_price >= 0),
  qty              integer not null check (qty between 1 and 99),
  line_total       integer not null check (line_total >= 0),
  primary key (order_id, samagri_item_id)
);

alter table public.payments add column samagri_order_id uuid references public.samagri_orders (id) on delete set null;
create index payments_samagri_order_idx on public.payments (samagri_order_id);

-- -------------------------------------------------------------------------------------
-- Pricing helper: validates a client cart [{ "item_id": uuid, "qty": int }, …] against the catalog.
-- Duplicate ids are merged; quantities are clamped to 1..99. Prices always come from the database.
-- -------------------------------------------------------------------------------------
create or replace function public.price_samagri_cart(p_items jsonb)
returns table (samagri_item_id uuid, item_name text, pack_label text, unit_price integer, qty integer, line_total integer)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_requested integer; v_priced integer;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'INVALID_CART'; end if;
  -- Validate shape before any cast, so bad input yields INVALID_CART rather than a raw cast error.
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where jsonb_typeof(e) <> 'object'
       or coalesce(e ->> 'item_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or (e ? 'qty' and (jsonb_typeof(e -> 'qty') <> 'number' or (e ->> 'qty') !~ '^[0-9]{1,4}$'))
  ) then
    raise exception 'INVALID_CART';
  end if;

  with cart as (
    select (e ->> 'item_id')::uuid as item_id
    from jsonb_array_elements(p_items) e
    group by 1
  )
  select count(*), count(s.id) into v_requested, v_priced
  from cart c left join public.samagri_items s on s.id = c.item_id and s.is_available and s.price > 0;

  if v_requested = 0 then raise exception 'EMPTY_CART'; end if;
  if v_requested > 80 then raise exception 'INVALID_CART'; end if;
  if v_priced <> v_requested then raise exception 'ITEM_UNAVAILABLE'; end if;

  return query
    with cart as (
      select (e ->> 'item_id')::uuid as item_id,
             least(99, greatest(1, sum(coalesce((e ->> 'qty')::integer, 1))))::integer as cart_qty
      from jsonb_array_elements(p_items) e
      group by 1
    )
    select s.id, s.name, s.pack_label, s.price, c.cart_qty, s.price * c.cart_qty
    from cart c join public.samagri_items s on s.id = c.item_id
    order by s.category, s.sort_order, s.name;
end $$;

-- Internal: inserts an order + its lines from a priced cart.
create or replace function public.insert_samagri_order(
  p_user uuid, p_items jsonb, p_fulfilment public.samagri_fulfilment, p_pooja_id uuid, p_booking_id uuid,
  p_contact_name text, p_contact_phone text, p_address_line text, p_locality text, p_city text, p_pincode text,
  p_lat double precision, p_lng double precision, p_notes text
) returns public.samagri_orders language plpgsql security definer set search_path = public, extensions as $$
declare
  v_settings public.platform_settings;
  v_subtotal integer;
  v_delivery integer := 0;
  v_order public.samagri_orders;
begin
  select coalesce(sum(c.line_total), 0) into v_subtotal from public.price_samagri_cart(p_items) c;

  if p_fulfilment = 'DELIVERY' then
    select * into v_settings from public.platform_settings where id = 1;
    v_delivery := case when v_subtotal >= v_settings.free_delivery_min then 0 else v_settings.delivery_fee end;
  end if;

  insert into public.samagri_orders (
    order_code, user_id, booking_id, pooja_id, fulfilment, status, items_subtotal, delivery_fee, total_amount,
    contact_name, contact_phone, address_line, locality, city, pincode, lat, lng, notes
  ) values (
    'YS-' || upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 8)),
    p_user, p_booking_id, p_pooja_id, p_fulfilment,
    case when p_fulfilment = 'DELIVERY' then 'PENDING_PAYMENT'::public.samagri_order_status else 'PLACED'::public.samagri_order_status end,
    v_subtotal, v_delivery, v_subtotal + v_delivery,
    p_contact_name, p_contact_phone, p_address_line, p_locality, p_city, p_pincode, p_lat, p_lng,
    nullif(left(trim(coalesce(p_notes, '')), 500), '')
  ) returning * into v_order;

  insert into public.samagri_order_items (order_id, samagri_item_id, item_name, pack_label, unit_price, qty, line_total)
  select v_order.id, c.samagri_item_id, c.item_name, c.pack_label, c.unit_price, c.qty, c.line_total
  from public.price_samagri_cart(p_items) c;

  return v_order;
end $$;

-- Default cart for a pooja: its required, available, priced items at their default quantities.
create or replace function public.pooja_default_cart(p_pooja_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('item_id', m.samagri_item_id, 'qty', m.default_qty)), '[]'::jsonb)
  from public.pooja_samagri_map m
  join public.samagri_items s on s.id = m.samagri_item_id
  where m.pooja_id = p_pooja_id and not m.is_optional and s.is_available and s.price > 0;
$$;

-- -------------------------------------------------------------------------------------
-- Devotee RPCs
-- -------------------------------------------------------------------------------------
create or replace function public.create_samagri_order(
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
  p_notes          text default null
) returns public.samagri_orders language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_phone text := right(regexp_replace(coalesce(p_contact_phone, ''), '\D', '', 'g'), 10);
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

  return public.insert_samagri_order(
    v_uid, p_items, 'DELIVERY', p_pooja_id, null,
    trim(p_contact_name), v_phone, trim(p_address_line), trim(p_locality), trim(p_city), trim(p_pincode),
    p_lat, p_lng, p_notes);
end $$;

create or replace function public.cancel_samagri_order(p_order_id uuid, p_reason text default null)
returns public.samagri_orders language plpgsql security definer set search_path = public as $$
declare v_o public.samagri_orders;
begin
  select * into v_o from public.samagri_orders where id = p_order_id for update;
  if v_o.id is null then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_o.user_id <> auth.uid() and not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if v_o.fulfilment <> 'DELIVERY' then raise exception 'INVALID_STATUS'; end if;   -- with-priest kits follow their booking
  if v_o.status not in ('PENDING_PAYMENT', 'PLACED') then raise exception 'INVALID_STATUS'; end if;
  update public.samagri_orders
     set status = 'CANCELLED', cancelled_at = now(), cancel_reason = nullif(left(trim(coalesce(p_reason, '')), 500), '')
   where id = p_order_id returning * into v_o;
  return v_o;
end $$;

-- -------------------------------------------------------------------------------------
-- create_booking: KIT bookings now carry an itemised samagri order (custom cart or the pooja default)
-- -------------------------------------------------------------------------------------
drop function public.create_booking(uuid, timestamptz, text, public.samagri_option, public.payment_option, public.assignment_mode,
  uuid, text, text, text, text, text, text, double precision, double precision, text);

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
  p_samagri_items    jsonb default null      -- KIT only: [{item_id, qty}]; null = the pooja's default kit
) returns public.bookings language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid();
  v_pooja public.poojas;
  v_settings public.platform_settings;
  v_phone text := right(regexp_replace(coalesce(p_contact_phone, ''), '\D', '', 'g'), 10);
  v_cart jsonb;
  v_samagri integer;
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

  -- Server-side pricing (mirrors packages/shared/src/pricing.ts)
  select * into v_settings from public.platform_settings where id = 1;
  v_total := v_pooja.base_dakshina + v_samagri + v_settings.platform_fee;
  v_advance := case when p_payment_option = 'ADVANCE'
                    then least(v_total, greatest(v_settings.min_advance, ceil(v_total * v_settings.advance_percent / 100.0)::integer))
                    else 0 end;

  insert into public.bookings (
    booking_code, user_id, pooja_id, requested_priest_id, requested_at, assignment_mode, scheduled_start, scheduled_end,
    muhurat_label, samagri_option, dakshina_amount, samagri_amount, platform_fee, total_amount,
    payment_option, advance_amount, locality, city, pincode, notes
  ) values (
    'YG-' || upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 8)),
    v_uid, v_pooja.id, case when p_assignment_mode = 'MANUAL' then p_priest_id end,
    case when p_assignment_mode = 'MANUAL' then now() end, p_assignment_mode,
    p_scheduled_start, p_scheduled_start + make_interval(mins => v_pooja.duration_minutes),
    left(trim(coalesce(p_muhurat_label, '')), 120), p_samagri_option, v_pooja.base_dakshina, v_samagri,
    v_settings.platform_fee, v_total, p_payment_option, v_advance, trim(p_locality), trim(p_city),
    trim(p_pincode), nullif(left(trim(coalesce(p_notes, '')), 1000), '')
  ) returning * into v_booking;

  insert into public.booking_private (booking_id, contact_name, contact_phone, address_line, lat, lng)
  values (v_booking.id, trim(p_contact_name), v_phone, trim(p_address_line), p_lat, p_lng);

  insert into public.booking_otps (booking_id, otp)
  values (v_booking.id, lpad((floor(random() * 10000))::integer::text, 4, '0'));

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

-- A with-priest kit follows its booking: delivered on completion, cancelled with the booking.
create or replace function public.sync_kit_order_with_booking()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'COMPLETED' then
      update public.samagri_orders set status = 'DELIVERED', delivered_at = now()
       where booking_id = new.id and fulfilment = 'WITH_PRIEST' and status <> 'CANCELLED';
    elsif new.status = 'CANCELLED' then
      update public.samagri_orders set status = 'CANCELLED', cancelled_at = now(), cancel_reason = 'Booking cancelled'
       where booking_id = new.id and fulfilment = 'WITH_PRIEST' and status <> 'DELIVERED';
    end if;
  end if;
  return new;
end $$;
create trigger bookings_sync_kit_order after update of status on public.bookings
  for each row execute function public.sync_kit_order_with_booking();

-- -------------------------------------------------------------------------------------
-- Payments: SAMAGRI_ORDER finalisation (service role only, via the Razorpay webhook)
-- -------------------------------------------------------------------------------------
create or replace function public.finalize_payment(
  p_payment_id           uuid,
  p_razorpay_payment_id  text,
  p_amount_paise         integer,
  p_raw                  jsonb
) returns public.payments language plpgsql security definer set search_path = public as $$
declare v_p public.payments; v_rupees integer;
begin
  select * into v_p from public.payments where id = p_payment_id for update;
  if v_p.id is null then raise exception 'PAYMENT_NOT_FOUND'; end if;
  if v_p.status = 'CAPTURED' then return v_p; end if;           -- idempotent
  if p_amount_paise < v_p.amount_paise then raise exception 'AMOUNT_MISMATCH'; end if;

  update public.payments
     set status = 'CAPTURED', razorpay_payment_id = coalesce(p_razorpay_payment_id, razorpay_payment_id),
         captured_at = now(), raw_event = p_raw
   where id = p_payment_id returning * into v_p;

  v_rupees := v_p.amount_paise / 100;

  if v_p.purpose = 'PRIEST_ONBOARDING' then
    update public.priests set is_verified_paid = true, paid_at = now() where id = v_p.user_id;
  elsif v_p.purpose in ('BOOKING_ADVANCE', 'BOOKING_BALANCE') then
    update public.bookings
       set amount_paid = least(total_amount, amount_paid + v_rupees),
           payment_status = case when amount_paid + v_rupees >= total_amount then 'PAID'::public.booking_payment_status
                                 else 'ADVANCE_PAID'::public.booking_payment_status end,
           requested_at = case when status = 'PENDING' and requested_priest_id is not null then now() else requested_at end
     where id = v_p.booking_id;
  elsif v_p.purpose = 'DAKSHINA_TIP' then
    update public.bookings set tip_amount = tip_amount + v_rupees where id = v_p.booking_id;
  elsif v_p.purpose = 'SAMAGRI_ORDER' then
    -- A payment that lands after a cancellation is still recorded (shows up as a refund due).
    update public.samagri_orders
       set payment_status = 'PAID', paid_at = now(),
           status = case when status = 'PENDING_PAYMENT' then 'PLACED'::public.samagri_order_status else status end
     where id = v_p.samagri_order_id;
  end if;
  return v_p;
end $$;

-- -------------------------------------------------------------------------------------
-- Admin RPCs
-- -------------------------------------------------------------------------------------
create or replace function public.admin_update_samagri_order_status(p_order_id uuid, p_status public.samagri_order_status)
returns public.samagri_orders language plpgsql security definer set search_path = public as $$
declare v_o public.samagri_orders;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_o from public.samagri_orders where id = p_order_id for update;
  if v_o.id is null then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_o.fulfilment <> 'DELIVERY' then raise exception 'INVALID_STATUS'; end if;
  if not (
       (v_o.status = 'PLACED' and p_status = 'PACKED')
    or (v_o.status = 'PACKED' and p_status = 'OUT_FOR_DELIVERY')
    or (v_o.status = 'OUT_FOR_DELIVERY' and p_status = 'DELIVERED')
    or (v_o.status in ('PENDING_PAYMENT', 'PLACED', 'PACKED') and p_status = 'CANCELLED')
  ) then
    raise exception 'INVALID_STATUS';
  end if;
  update public.samagri_orders
     set status = p_status,
         packed_at    = case when p_status = 'PACKED' then now() else packed_at end,
         shipped_at   = case when p_status = 'OUT_FOR_DELIVERY' then now() else shipped_at end,
         delivered_at = case when p_status = 'DELIVERED' then now() else delivered_at end,
         cancelled_at = case when p_status = 'CANCELLED' then now() else cancelled_at end,
         cancel_reason = case when p_status = 'CANCELLED' then coalesce(cancel_reason, 'Cancelled by Yagnika') else cancel_reason end
   where id = p_order_id returning * into v_o;
  return v_o;
end $$;

create or replace function public.admin_mark_samagri_refunded(p_order_id uuid)
returns public.samagri_orders language plpgsql security definer set search_path = public as $$
declare v_o public.samagri_orders;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_o from public.samagri_orders where id = p_order_id for update;
  if v_o.id is null then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_o.status <> 'CANCELLED' or v_o.payment_status <> 'PAID' or v_o.refunded_at is not null then raise exception 'INVALID_STATUS'; end if;
  update public.payments set status = 'REFUNDED' where samagri_order_id = p_order_id and status = 'CAPTURED';
  update public.samagri_orders set refunded_at = now() where id = p_order_id returning * into v_o;
  return v_o;
end $$;

create or replace function public.admin_dashboard_stats()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  return json_build_object(
    'total_users',           (select count(*) from public.profiles where role = 'USER'),
    'total_priests',         (select count(*) from public.priests),
    'active_priests',        (select count(*) from public.priests where is_verified_paid and verification_status = 'APPROVED'),
    'pending_verifications', (select count(*) from public.priests where verification_status = 'PENDING' and id_proof_path is not null),
    'total_bookings',        (select count(*) from public.bookings),
    'open_bookings',         (select count(*) from public.bookings where status in ('PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS')),
    'completed_bookings',    (select count(*) from public.bookings where status = 'COMPLETED'),
    'cancelled_bookings',    (select count(*) from public.bookings where status = 'CANCELLED'),
    'gross_collected',       (select coalesce(sum(amount_paise), 0) / 100 from public.payments where status = 'CAPTURED'),
    'onboarding_revenue',    (select coalesce(sum(amount_paise), 0) / 100 from public.payments where status = 'CAPTURED' and purpose = 'PRIEST_ONBOARDING'),
    'platform_fee_revenue',  (select coalesce(sum(platform_fee), 0) from public.bookings where status = 'COMPLETED'),
    'tips_total',            (select coalesce(sum(tip_amount), 0) from public.bookings),
    'refunds_due',           (select coalesce(sum(amount_paid), 0) from public.bookings where status = 'CANCELLED' and amount_paid > 0 and refunded_at is null)
                             + (select coalesce(sum(total_amount), 0) from public.samagri_orders where status = 'CANCELLED' and payment_status = 'PAID' and refunded_at is null),
    'samagri_orders_open',   (select count(*) from public.samagri_orders where fulfilment = 'DELIVERY' and status in ('PLACED', 'PACKED', 'OUT_FOR_DELIVERY')),
    'samagri_sales',         (select coalesce(sum(total_amount), 0) from public.samagri_orders
                               where (fulfilment = 'DELIVERY' and payment_status = 'PAID' and status <> 'CANCELLED')
                                  or (fulfilment = 'WITH_PRIEST' and status = 'DELIVERED'
                                      and exists (select 1 from public.bookings b
                                                  where b.id = samagri_orders.booking_id and b.payment_status = 'PAID')))
  );
end $$;

-- -------------------------------------------------------------------------------------
-- RLS, grants, realtime
-- -------------------------------------------------------------------------------------
alter table public.samagri_orders enable row level security;
alter table public.samagri_order_items enable row level security;

-- owner, admin, and (for with-priest kits) the assigned Pandit
create policy samagri_orders_select on public.samagri_orders for select to authenticated
  using (user_id = auth.uid() or public.is_admin()
         or (booking_id is not null and exists (select 1 from public.bookings b where b.id = booking_id and b.priest_id = auth.uid())));

create policy samagri_order_items_select on public.samagri_order_items for select to authenticated
  using (exists (select 1 from public.samagri_orders o where o.id = order_id));   -- inherits samagri_orders RLS

grant select on public.samagri_orders, public.samagri_order_items to authenticated;
grant all on public.samagri_orders, public.samagri_order_items to service_role;

-- internal helpers are not callable by clients
revoke execute on function public.insert_samagri_order(uuid, jsonb, public.samagri_fulfilment, uuid, uuid, text, text, text, text, text, text, double precision, double precision, text) from public, anon, authenticated;
revoke execute on function public.refresh_pooja_kit_price(uuid) from public, anon, authenticated;
revoke execute on function public.finalize_payment(uuid, text, integer, jsonb) from public, anon, authenticated;
grant execute on function public.finalize_payment(uuid, text, integer, jsonb) to service_role;

-- signed-in only
revoke execute on function public.create_booking(uuid, timestamptz, text, public.samagri_option, public.payment_option, public.assignment_mode,
  uuid, text, text, text, text, text, text, double precision, double precision, text, jsonb) from anon;
revoke execute on function public.create_samagri_order(jsonb, uuid, text, text, text, text, text, text, double precision, double precision, text) from anon;
revoke execute on function public.cancel_samagri_order(uuid, text) from anon;
revoke execute on function public.admin_update_samagri_order_status(uuid, public.samagri_order_status) from anon;
revoke execute on function public.admin_mark_samagri_refunded(uuid) from anon;
-- price_samagri_cart / pooja_default_cart stay public: they only read the public catalog.

alter publication supabase_realtime add table public.samagri_orders;
