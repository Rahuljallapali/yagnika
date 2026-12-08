-- =====================================================================================
-- Admin console, pictures, stock, payouts and contact privacy
--
--  * Pandit joining fee ₹2,100 (still editable in Admin → Settings)
--  * Pictures: samagri_items.image_url (poojas already have one), public Storage buckets
--      catalog-images  — admin uploads pooja / item photos
--      avatars         — each user uploads their own photo ({uid}/…); Pandits show it on their profile
--  * Contact privacy: phone numbers are never shown between devotees and Pandits — they talk
--    through in-app chat. booking_contact() no longer returns a phone, and phone numbers typed into
--    chat, reviews or a Pandit's bio are masked.
--  * Stock: optional per-item stock tracking with an audit trail of every movement
--  * Bookings: admin can see candidate Pandits, assign / reassign / unassign, auto-match,
--    move a booking forward and cancel
--  * Users: block / unblock (blocking a Pandit also suspends them), promote to admin
--  * Pandits: suspend / reinstate
--  * Payouts: what each Pandit is owed (dakshina + tips − cash they collected − payouts)
--  * Reviews: hide / unhide (hidden reviews don't count towards the rating)
--  * Home-page announcement banner (en / te / hi)
--  * Admin audit log
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Settings
-- -------------------------------------------------------------------------------------
alter table public.platform_settings alter column priest_onboarding_fee set default 2100;
update public.platform_settings set priest_onboarding_fee = 2100 where id = 1;

alter table public.platform_settings
  add column announcement        jsonb   not null default '{}'::jsonb check (jsonb_typeof(announcement) = 'object'),  -- {"en": "...", "te": "...", "hi": "..."}
  add column announcement_active boolean not null default false;

-- -------------------------------------------------------------------------------------
-- Admin audit log
-- -------------------------------------------------------------------------------------
create table public.admin_audit_log (
  id          bigint generated always as identity primary key,
  admin_id    uuid references public.profiles (id) on delete set null,
  action      text not null,
  entity      text not null,
  entity_id   text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index admin_audit_log_created_idx on public.admin_audit_log (created_at desc);
create index admin_audit_log_entity_idx on public.admin_audit_log (entity, entity_id);

create or replace function public.log_admin_action(p_action text, p_entity text, p_entity_id text, p_details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.admin_audit_log (admin_id, action, entity, entity_id, details)
  values (auth.uid(), p_action, p_entity, p_entity_id, coalesce(p_details, '{}'::jsonb));
$$;

-- -------------------------------------------------------------------------------------
-- Pictures
-- -------------------------------------------------------------------------------------
alter table public.samagri_items add column image_url text;
alter table public.samagri_items add constraint samagri_items_image_url_http check (image_url is null or image_url ~ '^https?://');
alter table public.poojas add constraint poojas_image_url_http check (image_url is null or image_url ~ '^https?://') not valid;
alter table public.profiles add constraint profiles_avatar_url_http check (avatar_url is null or avatar_url ~ '^https?://') not valid;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('catalog-images', 'catalog-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars',        'avatars',        true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Public buckets serve files by URL without a policy; these policies govern uploads and listing.
create policy "catalog images: admin read" on storage.objects for select to authenticated
  using (bucket_id = 'catalog-images' and public.is_admin());
create policy "catalog images: admin upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'catalog-images' and public.is_admin());
create policy "catalog images: admin update" on storage.objects for update to authenticated
  using (bucket_id = 'catalog-images' and public.is_admin());
create policy "catalog images: admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'catalog-images' and public.is_admin());

create policy "avatars: owner or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "avatars: owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: owner update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: owner or admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- -------------------------------------------------------------------------------------
-- Contact privacy
-- -------------------------------------------------------------------------------------
-- Masks Indian mobile numbers (optionally +91 / 91 / 0 prefixed, with spaces, dots or dashes).
create or replace function public.mask_phone_numbers(p text)
returns text language sql immutable set search_path = public as $$
  select case when p is null then null else
    regexp_replace(p, '(?<![0-9])(\+?[[:space:]]?91[[:space:].-]?|0)?[6-9]([[:space:].-]?[0-9]){9}(?![0-9])', '[number hidden]', 'g')
  end;
$$;

create or replace function public.mask_contact_text()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_table_name = 'messages' then
    new.body := left(public.mask_phone_numbers(new.body), 2000);
  elsif tg_table_name = 'reviews' then
    new.comment := left(public.mask_phone_numbers(new.comment), 1000);
  elsif tg_table_name = 'priests' then
    new.bio := public.mask_phone_numbers(new.bio);
  end if;
  return new;
end $$;

create trigger messages_mask_contact before insert or update of body on public.messages
  for each row execute function public.mask_contact_text();
create trigger reviews_mask_contact before insert or update of comment on public.reviews
  for each row execute function public.mask_contact_text();
create trigger priests_mask_contact before insert or update of bio on public.priests
  for each row execute function public.mask_contact_text();

update public.priests set bio = public.mask_phone_numbers(bio) where bio is not null;

-- Counterparty details after acceptance — without any phone number. Devotee and Pandit use the
-- in-app chat; only Admin can see phone numbers.
create or replace function public.booking_contact(p_booking_id uuid)
returns table (
  counterparty text, name text, phone text, address_line text, locality text, city text, pincode text,
  lat double precision, lng double precision
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_b public.bookings;
begin
  select * into v_b from public.bookings where id = p_booking_id;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.status not in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS', 'COMPLETED') or v_b.priest_id is null then
    raise exception 'CONTACT_LOCKED';
  end if;

  if v_b.user_id = auth.uid() then
    return query
      select 'PRIEST'::text, p.full_name, null::text, null::text, null::text, p.base_city, null::text,
             null::double precision, null::double precision
      from public.priests p where p.id = v_b.priest_id;
  elsif v_b.priest_id = auth.uid() then
    if not public.is_active_priest(auth.uid()) then raise exception 'PRIEST_NOT_ACTIVE'; end if;
    return query
      select 'DEVOTEE'::text, bp.contact_name, null::text, bp.address_line, v_b.locality, v_b.city, v_b.pincode, bp.lat, bp.lng
      from public.booking_private bp where bp.booking_id = v_b.id;
  else
    raise exception 'FORBIDDEN';
  end if;
end $$;

-- -------------------------------------------------------------------------------------
-- Users: blocking
-- -------------------------------------------------------------------------------------
alter table public.profiles
  add column is_blocked     boolean not null default false,
  add column blocked_reason text,
  add column blocked_at     timestamptz;

create or replace function public.is_blocked(p_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_blocked from public.profiles where id = p_uid), false);
$$;

-- Blocked accounts can't book, order, chat or review.
create or replace function public.guard_not_blocked()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_uid uuid;
begin
  v_uid := coalesce(to_jsonb(new) ->> 'user_id', to_jsonb(new) ->> 'sender_id')::uuid;
  if public.is_blocked(v_uid) then raise exception 'ACCOUNT_BLOCKED'; end if;
  return new;
end $$;

create trigger bookings_guard_blocked before insert on public.bookings
  for each row execute function public.guard_not_blocked();
create trigger samagri_orders_guard_blocked before insert on public.samagri_orders
  for each row execute function public.guard_not_blocked();
create trigger messages_guard_blocked before insert on public.messages
  for each row execute function public.guard_not_blocked();
create trigger reviews_guard_blocked before insert on public.reviews
  for each row execute function public.guard_not_blocked();

-- A blocked Pandit can never be put on a booking.
create or replace function public.guard_blocked_priest()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.priest_id is not null and new.priest_id is distinct from old.priest_id and public.is_blocked(new.priest_id) then
    raise exception 'PRIEST_UNAVAILABLE';
  end if;
  return new;
end $$;
create trigger bookings_guard_blocked_priest before update of priest_id on public.bookings
  for each row execute function public.guard_blocked_priest();

-- -------------------------------------------------------------------------------------
-- Pandits: suspend / reinstate
-- -------------------------------------------------------------------------------------
-- Internal: hands a Pandit's upcoming (not yet started) bookings back to matching.
create or replace function public.release_priest_bookings(p_priest_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_n integer := 0;
begin
  for v_id in
    select id from public.bookings
    where priest_id = p_priest_id and status in ('ACCEPTED', 'PRIEST_EN_ROUTE')
    for update
  loop
    insert into public.booking_declines (booking_id, priest_id) values (v_id, p_priest_id) on conflict do nothing;
    update public.bookings
       set priest_id = null, requested_priest_id = null, requested_at = null, status = 'PENDING',
           accepted_at = null, en_route_at = null
     where id = v_id;
    perform public.assign_best_priest(v_id);
    v_n := v_n + 1;
  end loop;
  -- unanswered direct requests to this Pandit go to someone else as well
  for v_id in
    select id from public.bookings
    where requested_priest_id = p_priest_id and priest_id is null and status = 'PENDING'
    for update
  loop
    insert into public.booking_declines (booking_id, priest_id) values (v_id, p_priest_id) on conflict do nothing;
    perform public.assign_best_priest(v_id);
  end loop;
  return v_n;
end $$;

create or replace function public.admin_set_priest_suspended(p_priest_id uuid, p_suspended boolean, p_reason text default null)
returns public.priests language plpgsql security definer set search_path = public as $$
declare v_row public.priests; v_released integer := 0;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_row from public.priests where id = p_priest_id for update;
  if v_row.id is null then raise exception 'PRIEST_PROFILE_MISSING'; end if;

  if p_suspended then
    if v_row.verification_status <> 'APPROVED' then raise exception 'INVALID_STATUS'; end if;
    update public.priests
       set verification_status = 'SUSPENDED', is_available = false,
           verification_notes = coalesce(nullif(trim(coalesce(p_reason, '')), ''), verification_notes)
     where id = p_priest_id returning * into v_row;
    v_released := public.release_priest_bookings(p_priest_id);
  else
    if v_row.verification_status <> 'SUSPENDED' then raise exception 'INVALID_STATUS'; end if;
    if public.is_blocked(p_priest_id) then raise exception 'ACCOUNT_BLOCKED'; end if;
    update public.priests set verification_status = 'APPROVED', verification_notes = null, is_available = true
     where id = p_priest_id returning * into v_row;
  end if;

  perform public.log_admin_action(case when p_suspended then 'priest.suspend' else 'priest.reinstate' end, 'priest', p_priest_id::text,
    jsonb_build_object('reason', nullif(trim(coalesce(p_reason, '')), ''), 'bookings_released', v_released));
  return v_row;
end $$;

-- Review decisions are now audited, and SUSPENDED goes through admin_set_priest_suspended().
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

create or replace function public.admin_set_user_blocked(p_user_id uuid, p_blocked boolean, p_reason text default null)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare v_p public.profiles;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_user_id = auth.uid() then raise exception 'CANNOT_MODIFY_SELF'; end if;
  select * into v_p from public.profiles where id = p_user_id for update;
  if v_p.id is null then raise exception 'USER_NOT_FOUND'; end if;
  if v_p.role = 'ADMIN' then raise exception 'CANNOT_MODIFY_ADMIN'; end if;

  update public.profiles
     set is_blocked = p_blocked,
         blocked_reason = case when p_blocked then nullif(left(trim(coalesce(p_reason, '')), 500), '') end,
         blocked_at = case when p_blocked then now() end
   where id = p_user_id returning * into v_p;

  -- Pandit accounts: blocking suspends them (and frees their bookings); unblocking reinstates.
  if p_blocked and exists (select 1 from public.priests where id = p_user_id and verification_status = 'APPROVED') then
    perform public.admin_set_priest_suspended(p_user_id, true, coalesce(nullif(trim(coalesce(p_reason, '')), ''), 'Account blocked'));
  elsif not p_blocked and exists (select 1 from public.priests where id = p_user_id and verification_status = 'SUSPENDED') then
    perform public.admin_set_priest_suspended(p_user_id, false, null);
  end if;

  perform public.log_admin_action(case when p_blocked then 'user.block' else 'user.unblock' end, 'user', p_user_id::text,
    jsonb_build_object('reason', v_p.blocked_reason));
  return v_p;
end $$;

-- Promote a devotee to admin, or demote an admin back to devotee.
create or replace function public.admin_set_user_role(p_user_id uuid, p_role public.user_role)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare v_p public.profiles;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_user_id = auth.uid() then raise exception 'CANNOT_MODIFY_SELF'; end if;
  if p_role not in ('USER', 'ADMIN') then raise exception 'INVALID_ROLE'; end if;
  select * into v_p from public.profiles where id = p_user_id for update;
  if v_p.id is null then raise exception 'USER_NOT_FOUND'; end if;
  if v_p.role = 'PRIEST' or exists (select 1 from public.priests where id = p_user_id) then raise exception 'INVALID_ROLE'; end if;
  if p_role = 'ADMIN' and v_p.is_blocked then raise exception 'ACCOUNT_BLOCKED'; end if;
  update public.profiles set role = p_role where id = p_user_id returning * into v_p;
  perform public.log_admin_action('user.role', 'user', p_user_id::text, jsonb_build_object('role', p_role));
  return v_p;
end $$;

-- -------------------------------------------------------------------------------------
-- Stock
-- -------------------------------------------------------------------------------------
alter table public.samagri_items
  add column track_stock  boolean not null default false,             -- false = always available (made to order)
  add column stock_qty    integer not null default 0,                 -- packs on hand; can go negative if oversold
  add column low_stock_at integer not null default 5 check (low_stock_at >= 0);

create table public.samagri_stock_movements (
  id               bigint generated always as identity primary key,
  samagri_item_id  uuid not null references public.samagri_items (id) on delete cascade,
  delta            integer not null,
  stock_after      integer not null,
  reason           text not null,
  order_id         uuid references public.samagri_orders (id) on delete set null,
  actor_id         uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now()
);
create index samagri_stock_movements_item_idx on public.samagri_stock_movements (samagri_item_id, created_at desc);
create index samagri_stock_movements_created_idx on public.samagri_stock_movements (created_at desc);

-- Every stock change is recorded. Code paths set yagnika.stock_reason / yagnika.stock_order for the
-- duration of their update; a direct edit in the admin table is logged as "Manual edit".
create or replace function public.log_stock_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.stock_qty is distinct from old.stock_qty then
    insert into public.samagri_stock_movements (samagri_item_id, delta, stock_after, reason, order_id, actor_id)
    values (new.id, new.stock_qty - old.stock_qty, new.stock_qty,
            coalesce(nullif(current_setting('yagnika.stock_reason', true), ''), 'Manual edit'),
            nullif(current_setting('yagnika.stock_order', true), '')::uuid,
            -- order-driven movements are system changes, not the devotee's
            case when nullif(current_setting('yagnika.stock_order', true), '') is null then auth.uid() end);
  end if;
  return null;
end $$;
create trigger samagri_items_stock_log after update of stock_qty on public.samagri_items
  for each row execute function public.log_stock_change();

-- Internal: moves stock for every tracked line of an order (p_sign -1 = take out, +1 = put back).
create or replace function public.apply_order_stock(p_order_id uuid, p_sign integer, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('yagnika.stock_reason', p_reason, true);
  perform set_config('yagnika.stock_order', p_order_id::text, true);
  update public.samagri_items s
     set stock_qty = s.stock_qty + p_sign * i.qty
    from public.samagri_order_items i
   where i.order_id = p_order_id and i.samagri_item_id = s.id and s.track_stock;
  perform set_config('yagnika.stock_reason', '', true);
  perform set_config('yagnika.stock_order', '', true);
end $$;

-- Stock leaves the shelf when an order is committed: a with-Pandit kit at booking time, a
-- delivery order once paid. It goes back if a committed order is cancelled.
create or replace function public.on_order_item_stock()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_status public.samagri_order_status;
begin
  select status into v_status from public.samagri_orders where id = new.order_id;
  if v_status in ('PLACED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED') then
    perform set_config('yagnika.stock_reason', 'Order placed', true);
    perform set_config('yagnika.stock_order', new.order_id::text, true);
    update public.samagri_items set stock_qty = stock_qty - new.qty where id = new.samagri_item_id and track_stock;
    perform set_config('yagnika.stock_reason', '', true);
    perform set_config('yagnika.stock_order', '', true);
  end if;
  return null;
end $$;
create trigger samagri_order_items_stock after insert on public.samagri_order_items
  for each row execute function public.on_order_item_stock();

create or replace function public.on_order_status_stock()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'PENDING_PAYMENT' and new.status in ('PLACED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED') then
    perform public.apply_order_stock(new.id, -1, 'Order paid');
  elsif old.status in ('PLACED', 'PACKED', 'OUT_FOR_DELIVERY') and new.status = 'CANCELLED' then
    perform public.apply_order_stock(new.id, 1, 'Order cancelled (restocked)');
  end if;
  return null;
end $$;
create trigger samagri_orders_stock after update of status on public.samagri_orders
  for each row execute function public.on_order_status_stock();

-- Cart pricing now refuses quantities beyond tracked stock.
create or replace function public.price_samagri_cart(p_items jsonb)
returns table (samagri_item_id uuid, item_name text, pack_label text, unit_price integer, qty integer, line_total integer)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_requested integer; v_priced integer;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'INVALID_CART'; end if;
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

  if exists (
    with cart as (
      select (e ->> 'item_id')::uuid as item_id,
             least(99, greatest(1, sum(coalesce((e ->> 'qty')::integer, 1))))::integer as cart_qty
      from jsonb_array_elements(p_items) e
      group by 1
    )
    select 1 from cart c join public.samagri_items s on s.id = c.item_id
    where s.track_stock and s.stock_qty < c.cart_qty
  ) then
    raise exception 'OUT_OF_STOCK';
  end if;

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

-- The default kit skips items that are out of stock.
create or replace function public.pooja_default_cart(p_pooja_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('item_id', m.samagri_item_id, 'qty', m.default_qty)), '[]'::jsonb)
  from public.pooja_samagri_map m
  join public.samagri_items s on s.id = m.samagri_item_id
  where m.pooja_id = p_pooja_id and not m.is_optional and s.is_available and s.price > 0
    and (not s.track_stock or s.stock_qty >= m.default_qty);
$$;

-- Receive stock (+) or write it off (−).
create or replace function public.admin_adjust_stock(p_item_id uuid, p_delta integer, p_reason text default null)
returns public.samagri_items language plpgsql security definer set search_path = public as $$
declare v_item public.samagri_items; v_reason text;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 100000 then raise exception 'INVALID_QUANTITY'; end if;
  v_reason := coalesce(nullif(left(trim(coalesce(p_reason, '')), 200), ''), case when p_delta > 0 then 'Stock received' else 'Stock written off' end);
  perform set_config('yagnika.stock_reason', v_reason, true);
  update public.samagri_items set stock_qty = stock_qty + p_delta, track_stock = true
   where id = p_item_id returning * into v_item;
  perform set_config('yagnika.stock_reason', '', true);
  if v_item.id is null then raise exception 'ITEM_NOT_FOUND'; end if;
  perform public.log_admin_action('stock.adjust', 'samagri_item', p_item_id::text,
    jsonb_build_object('delta', p_delta, 'reason', v_reason, 'stock_after', v_item.stock_qty));
  return v_item;
end $$;

-- Stock-take: set tracking, the exact count on hand and the low-stock alert level.
create or replace function public.admin_set_stock(
  p_item_id uuid, p_track_stock boolean, p_stock_qty integer, p_low_stock_at integer default null, p_reason text default null
) returns public.samagri_items language plpgsql security definer set search_path = public as $$
declare v_item public.samagri_items;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_track_stock is null or p_stock_qty is null or abs(p_stock_qty) > 1000000
     or (p_low_stock_at is not null and p_low_stock_at not between 0 and 100000) then
    raise exception 'INVALID_QUANTITY';
  end if;
  perform set_config('yagnika.stock_reason', coalesce(nullif(left(trim(coalesce(p_reason, '')), 200), ''), 'Stock count'), true);
  update public.samagri_items
     set track_stock = p_track_stock, stock_qty = p_stock_qty, low_stock_at = coalesce(p_low_stock_at, low_stock_at)
   where id = p_item_id returning * into v_item;
  perform set_config('yagnika.stock_reason', '', true);
  if v_item.id is null then raise exception 'ITEM_NOT_FOUND'; end if;
  perform public.log_admin_action('stock.set', 'samagri_item', p_item_id::text,
    jsonb_build_object('track_stock', p_track_stock, 'stock_qty', p_stock_qty, 'low_stock_at', v_item.low_stock_at));
  return v_item;
end $$;

-- -------------------------------------------------------------------------------------
-- Bookings: admin control
-- -------------------------------------------------------------------------------------
-- Every active Pandit, with how well they fit this booking.
create or replace function public.admin_booking_candidates(p_booking_id uuid)
returns table (
  priest_id uuid, full_name text, avatar_url text, base_city text, distance_km double precision,
  within_radius boolean, specialization_match boolean, is_available boolean, has_conflict boolean,
  declined boolean, rating_avg numeric, rating_count integer, completed_count integer,
  years_experience integer, languages text[]
) language plpgsql stable security definer set search_path = public, extensions as $$
#variable_conflict use_column
declare v_b public.bookings; v_loc extensions.geography; v_slug text;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_b from public.bookings where id = p_booking_id;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  select location into v_loc from public.booking_private where booking_id = p_booking_id;
  select slug into v_slug from public.poojas where id = v_b.pooja_id;

  return query
  select x.c_id, x.c_name, x.c_avatar, x.c_city, x.c_distance, x.c_within, x.c_spec, x.c_available,
         x.c_conflict, x.c_declined, x.c_rating, x.c_rating_count, x.c_completed, x.c_years, x.c_languages
  from (
    select p.id as c_id, p.full_name as c_name, pr.avatar_url as c_avatar, p.base_city as c_city,
           round((st_distance(p.base_location, v_loc) / 1000.0)::numeric, 1)::double precision as c_distance,
           coalesce(st_dwithin(p.base_location, v_loc, p.service_radius_km * 1000.0), false) as c_within,
           (cardinality(p.specializations) = 0 or v_slug = any (p.specializations)) as c_spec,
           p.is_available as c_available,
           exists (
             select 1 from public.bookings o
             where o.priest_id = p.id and o.id <> v_b.id
               and o.status in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS')
               and o.scheduled_start < v_b.scheduled_end + interval '1 hour'
               and o.scheduled_end + interval '1 hour' > v_b.scheduled_start
           ) as c_conflict,
           exists (select 1 from public.booking_declines d where d.booking_id = v_b.id and d.priest_id = p.id) as c_declined,
           p.rating_avg as c_rating, p.rating_count as c_rating_count, p.completed_count as c_completed,
           p.years_experience as c_years, p.languages as c_languages
    from public.priests p
    join public.profiles pr on pr.id = p.id
    where p.is_verified_paid and p.verification_status = 'APPROVED' and not pr.is_blocked and p.id <> v_b.user_id
  ) x
  order by (x.c_within and x.c_spec and x.c_available and not x.c_conflict and not x.c_declined) desc,
           x.c_conflict asc, x.c_distance asc nulls last, x.c_rating desc
  limit 200;
end $$;

-- Assign or reassign a Pandit. The booking becomes ACCEPTED for them straight away.
create or replace function public.admin_assign_priest(
  p_booking_id uuid, p_priest_id uuid, p_force boolean default false, p_note text default null
) returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_prev uuid;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.status not in ('PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE') then raise exception 'INVALID_STATUS'; end if;
  if v_b.scheduled_end <= now() then raise exception 'INVALID_SCHEDULE'; end if;
  if p_priest_id is null or p_priest_id = v_b.user_id or not exists (
    select 1 from public.priests p join public.profiles pr on pr.id = p.id
    where p.id = p_priest_id and p.is_verified_paid and p.verification_status = 'APPROVED' and not pr.is_blocked
  ) then
    raise exception 'PRIEST_UNAVAILABLE';
  end if;
  if v_b.priest_id = p_priest_id then return v_b; end if;
  if not coalesce(p_force, false) and exists (
    select 1 from public.bookings o
    where o.priest_id = p_priest_id and o.id <> v_b.id and o.status in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS')
      and o.scheduled_start < v_b.scheduled_end and o.scheduled_end > v_b.scheduled_start
  ) then
    raise exception 'SCHEDULE_CONFLICT';
  end if;

  v_prev := v_b.priest_id;
  if v_prev is not null then
    insert into public.booking_declines (booking_id, priest_id) values (v_b.id, v_prev) on conflict do nothing;
  end if;
  delete from public.booking_declines where booking_id = v_b.id and priest_id = p_priest_id;

  update public.bookings
     set priest_id = p_priest_id, requested_priest_id = p_priest_id, requested_at = now(),
         status = 'ACCEPTED', accepted_at = now(), en_route_at = null
   where id = p_booking_id returning * into v_b;

  perform public.log_admin_action(case when v_prev is null then 'booking.assign' else 'booking.reassign' end, 'booking', p_booking_id::text,
    jsonb_build_object('priest_id', p_priest_id, 'previous_priest_id', v_prev, 'forced', coalesce(p_force, false),
                       'note', nullif(left(trim(coalesce(p_note, '')), 500), '')));
  return v_b;
end $$;

-- Take the booking away from its Pandit and reopen it (optionally auto-matching someone new).
create or replace function public.admin_unassign_booking(p_booking_id uuid, p_auto_match boolean default true, p_note text default null)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_prev uuid;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.status not in ('ACCEPTED', 'PRIEST_EN_ROUTE') or v_b.priest_id is null then raise exception 'INVALID_STATUS'; end if;
  v_prev := v_b.priest_id;
  insert into public.booking_declines (booking_id, priest_id) values (v_b.id, v_prev) on conflict do nothing;
  update public.bookings
     set priest_id = null, requested_priest_id = null, requested_at = null, status = 'PENDING',
         accepted_at = null, en_route_at = null
   where id = p_booking_id;
  if coalesce(p_auto_match, true) then perform public.assign_best_priest(p_booking_id); end if;
  select * into v_b from public.bookings where id = p_booking_id;
  perform public.log_admin_action('booking.unassign', 'booking', p_booking_id::text,
    jsonb_build_object('previous_priest_id', v_prev, 'auto_match', coalesce(p_auto_match, true),
                       'note', nullif(left(trim(coalesce(p_note, '')), 500), '')));
  return v_b;
end $$;

-- Re-run automatic matching for an open booking (sends it as a direct request to the best fit).
create or replace function public.admin_auto_assign(p_booking_id uuid)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_pick uuid;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.status <> 'PENDING' or v_b.priest_id is not null then raise exception 'INVALID_STATUS'; end if;
  v_pick := public.assign_best_priest(p_booking_id);
  select * into v_b from public.bookings where id = p_booking_id;
  perform public.log_admin_action('booking.auto_match', 'booking', p_booking_id::text, jsonb_build_object('requested_priest_id', v_pick));
  return v_b;
end $$;

-- Move a booking forward when the Pandit can't (e.g. no network at the venue). No OTP needed.
create or replace function public.admin_advance_booking(p_booking_id uuid, p_status public.booking_status, p_note text default null)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_from public.booking_status;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.priest_id is null then raise exception 'INVALID_STATUS'; end if;
  v_from := v_b.status;
  if not (
       (v_from = 'ACCEPTED' and p_status = 'PRIEST_EN_ROUTE')
    or (v_from in ('ACCEPTED', 'PRIEST_EN_ROUTE') and p_status = 'IN_PROGRESS')
    or (v_from in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS') and p_status = 'COMPLETED')
  ) then
    raise exception 'INVALID_STATUS';
  end if;
  update public.bookings
     set status = p_status,
         en_route_at  = case when p_status in ('PRIEST_EN_ROUTE', 'IN_PROGRESS', 'COMPLETED') then coalesce(en_route_at, now()) else en_route_at end,
         started_at   = case when p_status in ('IN_PROGRESS', 'COMPLETED') then coalesce(started_at, now()) else started_at end,
         completed_at = case when p_status = 'COMPLETED' then now() else completed_at end
   where id = p_booking_id returning * into v_b;
  if p_status = 'COMPLETED' then
    update public.priests set completed_count = completed_count + 1 where id = v_b.priest_id;
  end if;
  perform public.log_admin_action('booking.status', 'booking', p_booking_id::text,
    jsonb_build_object('from', v_from, 'to', p_status, 'note', nullif(left(trim(coalesce(p_note, '')), 500), '')));
  return v_b;
end $$;

create or replace function public.admin_cancel_booking(p_booking_id uuid, p_reason text default null)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  v_b := public.cancel_booking(p_booking_id, coalesce(nullif(trim(coalesce(p_reason, '')), ''), 'Cancelled by Yagnika'));
  perform public.log_admin_action('booking.cancel', 'booking', p_booking_id::text, jsonb_build_object('reason', v_b.cancel_reason));
  return v_b;
end $$;

-- -------------------------------------------------------------------------------------
-- Pandit payouts
-- -------------------------------------------------------------------------------------
create table public.priest_payouts (
  id          uuid primary key default gen_random_uuid(),
  priest_id   uuid not null references public.priests (id) on delete restrict,
  direction   text not null default 'TO_PRIEST' check (direction in ('TO_PRIEST', 'FROM_PRIEST')),
  amount      integer not null check (amount > 0),
  method      text not null check (method in ('UPI', 'BANK', 'CASH', 'OTHER')),
  reference   text,
  note        text,
  paid_at     timestamptz not null default now(),
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index priest_payouts_priest_idx on public.priest_payouts (priest_id, paid_at desc);

-- earned   = dakshina + tips on completed bookings
-- cash     = cash the Pandit collected from devotees on those bookings (it includes Yagnika's share)
-- balance  = earned − cash − paid to Pandit + received from Pandit   (negative = Pandit owes Yagnika)
create or replace function public.priest_balance_rows(p_priest_id uuid default null)
returns table (
  priest_id uuid, full_name text, completed_bookings integer, earned integer, cash_collected integer,
  paid_to_priest integer, received_from_priest integer, balance integer, last_payout_at timestamptz
) language sql stable security definer set search_path = public as $$
  with x as (
    select p.id, p.full_name,
      (select count(*) from public.bookings b where b.priest_id = p.id and b.status = 'COMPLETED')::integer as n,
      (select coalesce(sum(b.dakshina_amount + b.tip_amount), 0) from public.bookings b
        where b.priest_id = p.id and b.status = 'COMPLETED')::integer as earned,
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
  where p_priest_id is not null or n > 0 or paid > 0 or received > 0
  order by earned - cash - paid + received desc, full_name;
$$;

create or replace function public.admin_priest_balances()
returns table (
  priest_id uuid, full_name text, completed_bookings integer, earned integer, cash_collected integer,
  paid_to_priest integer, received_from_priest integer, balance integer, last_payout_at timestamptz
) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  return query select * from public.priest_balance_rows(null);
end $$;

create or replace function public.my_priest_balance()
returns table (
  priest_id uuid, full_name text, completed_bookings integer, earned integer, cash_collected integer,
  paid_to_priest integer, received_from_priest integer, balance integer, last_payout_at timestamptz
) language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.priests where id = auth.uid()) then raise exception 'PRIEST_PROFILE_MISSING'; end if;
  return query select * from public.priest_balance_rows(auth.uid());
end $$;

create or replace function public.admin_record_payout(
  p_priest_id uuid, p_amount integer, p_method text, p_direction text default 'TO_PRIEST',
  p_reference text default null, p_note text default null
) returns public.priest_payouts language plpgsql security definer set search_path = public as $$
declare v_row public.priest_payouts;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if not exists (select 1 from public.priests where id = p_priest_id) then raise exception 'PRIEST_PROFILE_MISSING'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000 then raise exception 'INVALID_PAYOUT'; end if;
  if coalesce(p_method, '') not in ('UPI', 'BANK', 'CASH', 'OTHER') or coalesce(p_direction, '') not in ('TO_PRIEST', 'FROM_PRIEST') then
    raise exception 'INVALID_REQUEST';
  end if;
  insert into public.priest_payouts (priest_id, direction, amount, method, reference, note, created_by)
  values (p_priest_id, p_direction, p_amount, p_method, nullif(left(trim(coalesce(p_reference, '')), 120), ''),
          nullif(left(trim(coalesce(p_note, '')), 500), ''), auth.uid())
  returning * into v_row;
  perform public.log_admin_action('payout.record', 'priest', p_priest_id::text,
    jsonb_build_object('payout_id', v_row.id, 'amount', p_amount, 'direction', p_direction, 'method', p_method));
  return v_row;
end $$;

-- -------------------------------------------------------------------------------------
-- Reviews: moderation
-- -------------------------------------------------------------------------------------
alter table public.reviews
  add column is_hidden     boolean not null default false,
  add column hidden_reason text;

create or replace function public.refresh_priest_rating()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.priests p
     set rating_avg = coalesce((select round(avg(rating)::numeric, 2) from public.reviews r where r.priest_id = p.id and not r.is_hidden), 0),
         rating_count = (select count(*) from public.reviews r where r.priest_id = p.id and not r.is_hidden)
   where p.id = coalesce(new.priest_id, old.priest_id);
  return null;
end $$;

create or replace function public.admin_set_review_hidden(p_review_id uuid, p_hidden boolean, p_reason text default null)
returns public.reviews language plpgsql security definer set search_path = public as $$
declare v_r public.reviews;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  update public.reviews
     set is_hidden = p_hidden,
         hidden_reason = case when p_hidden then nullif(left(trim(coalesce(p_reason, '')), 300), '') end
   where id = p_review_id returning * into v_r;
  if v_r.id is null then raise exception 'REVIEW_NOT_FOUND'; end if;
  perform public.log_admin_action(case when p_hidden then 'review.hide' else 'review.unhide' end, 'review', p_review_id::text,
    jsonb_build_object('reason', v_r.hidden_reason));
  return v_r;
end $$;

drop policy reviews_read on public.reviews;
create policy reviews_read on public.reviews for select to anon, authenticated
  using (not is_hidden or user_id = auth.uid() or public.is_admin());

-- -------------------------------------------------------------------------------------
-- Dashboard
-- -------------------------------------------------------------------------------------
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
    'refunds_due',           (select coalesce(sum(amount_paid), 0) from public.bookings where status = 'CANCELLED' and amount_paid > 0 and refunded_at is null)
                             + (select coalesce(sum(total_amount), 0) from public.samagri_orders where status = 'CANCELLED' and payment_status = 'PAID' and refunded_at is null),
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

-- -------------------------------------------------------------------------------------
-- RLS, grants, realtime
-- -------------------------------------------------------------------------------------
alter table public.admin_audit_log         enable row level security;
alter table public.samagri_stock_movements enable row level security;
alter table public.priest_payouts          enable row level security;

create policy admin_audit_log_admin on public.admin_audit_log for select to authenticated using (public.is_admin());
create policy stock_movements_admin on public.samagri_stock_movements for select to authenticated using (public.is_admin());
create policy priest_payouts_select on public.priest_payouts for select to authenticated
  using (priest_id = auth.uid() or public.is_admin());

-- Admin can read booking chats (disputes, support). Writing stays participants-only.
create policy messages_admin_select on public.messages for select to authenticated using (public.is_admin());

grant select on public.admin_audit_log, public.samagri_stock_movements, public.priest_payouts to authenticated;
grant all on public.admin_audit_log, public.samagri_stock_movements, public.priest_payouts to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Internal helpers: not callable by clients
revoke execute on function public.log_admin_action(text, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.apply_order_stock(uuid, integer, text) from public, anon, authenticated;
revoke execute on function public.release_priest_bookings(uuid) from public, anon, authenticated;
revoke execute on function public.priest_balance_rows(uuid) from public, anon, authenticated;
revoke execute on function public.is_blocked(uuid) from public, anon, authenticated;

-- Signed-in only
revoke execute on function public.admin_set_priest_suspended(uuid, boolean, text) from anon;
revoke execute on function public.admin_review_priest(uuid, public.verification_status, text) from anon;
revoke execute on function public.admin_set_user_blocked(uuid, boolean, text) from anon;
revoke execute on function public.admin_set_user_role(uuid, public.user_role) from anon;
revoke execute on function public.admin_adjust_stock(uuid, integer, text) from anon;
revoke execute on function public.admin_set_stock(uuid, boolean, integer, integer, text) from anon;
revoke execute on function public.admin_booking_candidates(uuid) from anon;
revoke execute on function public.admin_assign_priest(uuid, uuid, boolean, text) from anon;
revoke execute on function public.admin_unassign_booking(uuid, boolean, text) from anon;
revoke execute on function public.admin_auto_assign(uuid) from anon;
revoke execute on function public.admin_advance_booking(uuid, public.booking_status, text) from anon;
revoke execute on function public.admin_cancel_booking(uuid, text) from anon;
revoke execute on function public.admin_priest_balances() from anon;
revoke execute on function public.my_priest_balance() from anon;
revoke execute on function public.admin_record_payout(uuid, integer, text, text, text, text) from anon;
revoke execute on function public.admin_set_review_hidden(uuid, boolean, text) from anon;
revoke execute on function public.booking_contact(uuid) from anon;

alter publication supabase_realtime add table public.samagri_items;
