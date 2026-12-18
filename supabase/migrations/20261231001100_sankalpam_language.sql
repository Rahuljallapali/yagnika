-- =====================================================================================
-- Sankalpam details and the devotee's preferred language
--
-- Sankalpam: the family gotra, the people the pooja is for (name and birth nakshatra) and the
-- purpose. The devotee fills it in (or edits it) until the pooja starts; the assigned Pandit
-- sees it once he has accepted, like the address. Kept apart from bookings so leads never
-- show it.
--
-- Language: for auto-assigned bookings the devotee can ask for a Pandit who speaks a language.
-- Auto-match tries Pandits who speak it first; leads show it so Pandits know before accepting.
-- =====================================================================================

create table public.booking_sankalpam (
  booking_id  uuid primary key references public.bookings (id) on delete cascade,
  gotra       text,
  members     jsonb not null default '[]'::jsonb,   -- [{ "name": text, "nakshatra": 1..27 | null }]
  purpose     text,
  updated_at  timestamptz not null default now()
);
alter table public.booking_sankalpam enable row level security;
create policy booking_sankalpam_read on public.booking_sankalpam for select to authenticated using (
  public.is_admin() or exists (
    select 1 from public.bookings b
    where b.id = booking_id
      and (b.user_id = auth.uid()
           or (b.priest_id = auth.uid() and b.status in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS', 'COMPLETED')))
  )
);
grant select on public.booking_sankalpam to authenticated;

create or replace function public.set_booking_sankalpam(p_booking_id uuid, p_gotra text, p_members jsonb, p_purpose text default null)
returns public.booking_sankalpam language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_row public.booking_sankalpam; v_members jsonb := '[]'::jsonb; v_m jsonb; v_name text; v_n integer;
begin
  select * into v_b from public.bookings where id = p_booking_id and user_id = auth.uid();
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.status not in ('PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE') then raise exception 'INVALID_STATUS'; end if;
  if p_members is not null and jsonb_typeof(p_members) <> 'array' then raise exception 'INVALID_SANKALPAM'; end if;
  if jsonb_array_length(coalesce(p_members, '[]'::jsonb)) > 15 then raise exception 'INVALID_SANKALPAM'; end if;
  for v_m in select * from jsonb_array_elements(coalesce(p_members, '[]'::jsonb)) loop
    v_name := left(trim(coalesce(v_m ->> 'name', '')), 80);
    if v_name = '' then continue; end if;
    v_n := case when (v_m ->> 'nakshatra') ~ '^[0-9]{1,2}$' then (v_m ->> 'nakshatra')::integer end;
    if v_n is not null and v_n not between 1 and 27 then v_n := null; end if;
    v_members := v_members || jsonb_build_array(jsonb_build_object('name', v_name, 'nakshatra', v_n));
  end loop;
  insert into public.booking_sankalpam (booking_id, gotra, members, purpose, updated_at)
  values (p_booking_id, nullif(left(trim(coalesce(p_gotra, '')), 80), ''), v_members, nullif(left(trim(coalesce(p_purpose, '')), 300), ''), now())
  on conflict (booking_id) do update
    set gotra = excluded.gotra, members = excluded.members, purpose = excluded.purpose, updated_at = now()
  returning * into v_row;
  -- the Pandit already has the job: tell him (at most one message every few minutes)
  if v_b.priest_id is not null then
    perform public.queue_notification('JOB_SANKALPAM', p_booking_id, v_b.priest_id, '{}'::jsonb, true);
  end if;
  return v_row;
end $$;
revoke execute on function public.set_booking_sankalpam(uuid, text, jsonb, text) from anon;
grant execute on function public.set_booking_sankalpam(uuid, text, jsonb, text) to authenticated;

alter table public.bookings add column preferred_language text check (char_length(preferred_language) <= 30);

-- -------------------------------------------------------------------------------------
-- Latest versions with the language added
-- -------------------------------------------------------------------------------------

-- from 20261231000600_priest_leave.sql
drop function public.create_booking(uuid, timestamptz, text, public.samagri_option, public.payment_option, public.assignment_mode, uuid, text, text, text, text, text, text, double precision, double precision, text, jsonb, text);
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
  p_coupon_code      text default null,      -- null = apply the best automatic offer, if any
  p_language         text default null       -- AUTO only: a Pandit who speaks this language, if possible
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

  if p_assignment_mode = 'MANUAL' and p_priest_id is not null and p_scheduled_start is not null
     and public.priest_on_leave(p_priest_id, p_scheduled_start, p_scheduled_start + make_interval(mins => coalesce(v_pooja.duration_max_minutes, v_pooja.duration_minutes))) then
    raise exception 'PRIEST_ON_LEAVE';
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
    total_amount, payment_option, advance_amount, payment_status, locality, city, pincode, notes, commission_amount,
    preferred_language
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
    trim(p_locality), trim(p_city), trim(p_pincode), nullif(left(trim(coalesce(p_notes, '')), 1000), ''), v_commission,
    case when p_assignment_mode = 'AUTO' then nullif(left(trim(coalesce(p_language, '')), 30), '') end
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

revoke execute on function public.create_booking(uuid, timestamptz, text, public.samagri_option, public.payment_option, public.assignment_mode, uuid, text, text, text, text, text, text, double precision, double precision, text, jsonb, text, text) from anon;
grant execute on function public.create_booking(uuid, timestamptz, text, public.samagri_option, public.payment_option, public.assignment_mode, uuid, text, text, text, text, text, text, double precision, double precision, text, jsonb, text, text) to authenticated;

-- from 20261231000600_priest_leave.sql
create or replace function public.assign_best_priest(p_booking_id uuid)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  v_booking public.bookings;
  v_loc extensions.geography;
  v_slug text;
  v_priest uuid;
begin
  select * into v_booking from public.bookings where id = p_booking_id for update;
  select location into v_loc from public.booking_private where booking_id = p_booking_id;
  select slug into v_slug from public.poojas where id = v_booking.pooja_id;

  select p.id into v_priest
  from public.priests p
  where p.is_verified_paid
    and p.verification_status = 'APPROVED'
    and p.is_available
    and p.id <> v_booking.user_id
    and st_dwithin(p.base_location, v_loc, p.service_radius_km * 1000.0)
    and (cardinality(p.specializations) = 0 or v_slug = any (p.specializations))
    and not exists (select 1 from public.booking_declines d where d.booking_id = p_booking_id and d.priest_id = p.id)
    and not public.priest_on_leave(p.id, v_booking.scheduled_start, v_booking.scheduled_end)
    and not exists (
      select 1 from public.bookings o
      where o.priest_id = p.id
        and o.status in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS')
        and o.scheduled_start < v_booking.scheduled_end + interval '1 hour'
        and o.scheduled_end + interval '1 hour' > v_booking.scheduled_start
    )
  order by (v_booking.preferred_language is null or v_booking.preferred_language = any (p.languages)) desc,
           p.rating_avg desc, p.rating_count desc, st_distance(p.base_location, v_loc) asc
  limit 1;

  update public.bookings
     set requested_priest_id = v_priest, requested_at = case when v_priest is null then null else now() end
   where id = p_booking_id;
  return v_priest;
end $$;


-- from 20261231000600_priest_leave.sql
drop function public.nearby_leads();
create function public.nearby_leads()
returns table (
  booking_id uuid, booking_code text, pooja_id uuid, pooja_name text, pooja_slug text, deity text,
  duration_minutes integer, scheduled_start timestamptz, scheduled_end timestamptz, muhurat_label text,
  samagri_option public.samagri_option, dakshina_amount integer, samagri_amount integer, total_amount integer,
  payment_option public.payment_option, payment_status public.booking_payment_status,
  locality text, city text, pincode text, distance_km double precision, is_direct_request boolean,
  created_at timestamptz, commission_amount integer, direct_balance integer, preferred_language text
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
         b.created_at, b.commission_amount, b.direct_balance, b.preferred_language
  from public.bookings b
  join public.booking_private bp on bp.booking_id = b.id
  join public.poojas po on po.id = b.pooja_id
  where b.status = 'PENDING'
    and b.priest_id is null
    and b.scheduled_start > now()
    and b.user_id <> v_me.id
    and not public.priest_on_leave(v_me.id, b.scheduled_start, b.scheduled_end)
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

revoke execute on function public.nearby_leads() from anon;
grant execute on function public.nearby_leads() to authenticated;
