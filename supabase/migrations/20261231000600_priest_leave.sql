-- =====================================================================================
-- Pandit days off
--
-- A Pandit marks whole days (IST) when he is away. On those days he gets no leads or lead
-- alerts, auto-match skips him, devotees can't request him, and he can't accept a booking.
-- He can't mark a day off while he has an accepted booking on it (release it or contact
-- support first). Direct requests waiting on him for those days go to the next best Pandit.
-- The functions below the helpers are the latest versions with the leave check added.
-- =====================================================================================

create table public.priest_leaves (
  id          uuid primary key default gen_random_uuid(),
  priest_id   uuid not null references public.priests (id) on delete cascade,
  starts_on   date not null,
  ends_on     date not null,
  note        text,
  created_at  timestamptz not null default now(),
  check (ends_on >= starts_on and ends_on <= starts_on + 90)
);
create index priest_leaves_priest_idx on public.priest_leaves (priest_id, ends_on);
alter table public.priest_leaves enable row level security;
create policy priest_leaves_read on public.priest_leaves for select to authenticated
  using (priest_id = auth.uid() or public.is_admin());
grant select on public.priest_leaves to authenticated;

-- Whether any IST day of [p_start, p_end) is a day off for the Pandit.
create or replace function public.priest_on_leave(p_priest uuid, p_start timestamptz, p_end timestamptz)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.priest_leaves l
    where l.priest_id = p_priest
      and l.starts_on <= ((greatest(p_end, p_start + interval '1 second') - interval '1 second') at time zone 'Asia/Kolkata')::date
      and l.ends_on >= (p_start at time zone 'Asia/Kolkata')::date
  );
$$;
revoke execute on function public.priest_on_leave(uuid, timestamptz, timestamptz) from public, anon, authenticated;

-- Used by rescheduling: no other active job overlapping, and not a day off.
create or replace function public.priest_is_free(p_priest uuid, p_start timestamptz, p_end timestamptz, p_exclude uuid default null)
returns boolean language sql stable security definer set search_path = public as $$
  select not public.priest_on_leave(p_priest, p_start, p_end) and not exists (
    select 1 from public.bookings o
    where o.priest_id = p_priest and o.id is distinct from p_exclude
      and o.status in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS')
      and o.scheduled_start < p_end and o.scheduled_end > p_start
  );
$$;

create or replace function public.add_priest_leave(p_starts date, p_ends date, p_note text default null)
returns public.priest_leaves language plpgsql security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Kolkata')::date; v_row public.priest_leaves; v_b record;
begin
  if not exists (select 1 from public.priests where id = auth.uid()) then raise exception 'PRIEST_PROFILE_MISSING'; end if;
  if p_starts is null or p_ends is null or p_starts < v_today or p_ends < p_starts or p_ends > p_starts + 90
     or p_starts > v_today + 365 then
    raise exception 'INVALID_DATES';
  end if;
  if exists (
    select 1 from public.bookings b
    where b.priest_id = auth.uid() and b.status in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS')
      and (b.scheduled_start at time zone 'Asia/Kolkata')::date <= p_ends
      and ((b.scheduled_end - interval '1 second') at time zone 'Asia/Kolkata')::date >= p_starts
  ) then
    raise exception 'LEAVE_HAS_BOOKINGS';
  end if;
  insert into public.priest_leaves (priest_id, starts_on, ends_on, note)
  values (auth.uid(), p_starts, p_ends, nullif(left(trim(coalesce(p_note, '')), 200), ''))
  returning * into v_row;
  -- Requests waiting on him for those days go to the next best Pandit.
  for v_b in
    select b.id from public.bookings b
    where b.requested_priest_id = auth.uid() and b.status = 'PENDING' and b.priest_id is null and b.scheduled_start > now()
      and public.priest_on_leave(auth.uid(), b.scheduled_start, b.scheduled_end)
  loop
    perform public.assign_best_priest(v_b.id);
  end loop;
  return v_row;
end $$;
revoke execute on function public.add_priest_leave(date, date, text) from anon;
grant execute on function public.add_priest_leave(date, date, text) to authenticated;

create or replace function public.remove_priest_leave(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.priest_leaves where id = p_id and priest_id = auth.uid();
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;
revoke execute on function public.remove_priest_leave(uuid) from anon;
grant execute on function public.remove_priest_leave(uuid) to authenticated;

-- A Pandit's coming days off (dates only), so the booking calendar can grey them out.
create or replace function public.priest_days_off(p_priest_id uuid)
returns table (starts_on date, ends_on date) language sql stable security definer set search_path = public as $$
  select l.starts_on, l.ends_on from public.priest_leaves l
  where l.priest_id = p_priest_id and l.ends_on >= (now() at time zone 'Asia/Kolkata')::date
  order by l.starts_on;
$$;
grant execute on function public.priest_days_off(uuid) to anon, authenticated;

-- -------------------------------------------------------------------------------------
-- Latest versions of the matching functions, with the leave check
-- -------------------------------------------------------------------------------------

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
  order by p.rating_avg desc, p.rating_count desc, st_distance(p.base_location, v_loc) asc
  limit 1;

  update public.bookings
     set requested_priest_id = v_priest, requested_at = case when v_priest is null then null else now() end
   where id = p_booking_id;
  return v_priest;
end $$;


create or replace function public.accept_booking(p_booking_id uuid)
returns public.bookings language plpgsql security definer set search_path = public, extensions as $$
declare v_me public.priests; v_b public.bookings; v_loc extensions.geography;
begin
  select * into v_me from public.priests where id = auth.uid();
  if v_me.id is null then raise exception 'PRIEST_PROFILE_MISSING'; end if;
  if not (v_me.is_verified_paid and v_me.verification_status = 'APPROVED') then raise exception 'PRIEST_NOT_ACTIVE'; end if;

  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  select location into v_loc from public.booking_private where booking_id = p_booking_id;

  if v_b.status <> 'PENDING' or v_b.priest_id is not null or v_b.scheduled_start <= now()
     or v_b.user_id = v_me.id
     or (v_b.requested_priest_id is not null and v_b.requested_priest_id <> v_me.id
         and v_b.requested_at >= now() - interval '30 minutes')
     or (v_b.payment_option = 'ADVANCE' and v_b.payment_status = 'UNPAID')
     or exists (select 1 from public.booking_declines d where d.booking_id = v_b.id and d.priest_id = v_me.id)
     or (v_b.requested_priest_id is distinct from v_me.id
         and not st_dwithin(v_me.base_location, v_loc, v_me.service_radius_km * 1000.0)) then
    raise exception 'BOOKING_NOT_AVAILABLE';
  end if;

  if public.priest_on_leave(v_me.id, v_b.scheduled_start, v_b.scheduled_end) then raise exception 'ON_LEAVE'; end if;

  if exists (
    select 1 from public.bookings o
    where o.priest_id = v_me.id and o.status in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS')
      and o.scheduled_start < v_b.scheduled_end and o.scheduled_end > v_b.scheduled_start
  ) then
    raise exception 'SCHEDULE_CONFLICT';
  end if;

  update public.bookings
     set priest_id = v_me.id, requested_priest_id = v_me.id, status = 'ACCEPTED', accepted_at = now()
   where id = p_booking_id returning * into v_b;
  return v_b;
end $$;


create or replace function public.nearby_leads()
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


create or replace function public.claim_lead_alerts()
returns table (
  priest_id uuid, booking_id uuid, is_direct boolean, pooja_name text, pooja_translations jsonb,
  scheduled_start timestamptz, locality text, city text, locale text
) language sql security definer set search_path = public, extensions as $$
  with open_leads as (
    select b.id, b.user_id, b.requested_priest_id, b.requested_at, b.scheduled_start, b.scheduled_end, b.locality, b.city,
           bp.location, po.slug, po.name, po.translations
    from public.bookings b
    join public.booking_private bp on bp.booking_id = b.id
    join public.poojas po on po.id = b.pooja_id
    where b.status = 'PENDING'
      and b.priest_id is null
      and b.scheduled_start > now()
      and b.created_at > now() - interval '7 days'
      and (b.payment_option = 'PAY_AFTER' or b.payment_status <> 'UNPAID')
  ),
  recipients as (
    select l.*, pr.id as priest, coalesce(l.requested_priest_id = pr.id, false) as direct, pf.preferred_language
    from open_leads l
    join public.priests pr on pr.is_verified_paid and pr.verification_status = 'APPROVED' and pr.is_available
    join public.profiles pf on pf.id = pr.id and not pf.is_blocked
    where pr.id <> l.user_id
      and not public.priest_on_leave(pr.id, l.scheduled_start, l.scheduled_end)
      and not exists (select 1 from public.booking_declines d where d.booking_id = l.id and d.priest_id = pr.id)
      and (
        l.requested_priest_id = pr.id
        or ((l.requested_priest_id is null or l.requested_at < now() - interval '30 minutes')
            and st_dwithin(pr.base_location, l.location, pr.service_radius_km * 1000.0)
            and (cardinality(pr.specializations) = 0 or l.slug = any (pr.specializations)))
      )
  ),
  claimed as (
    insert into public.notification_log (key)
    select 'LEAD:' || id || ':' || priest from recipients
    on conflict (key) do nothing
    returning key
  )
  select r.priest, r.id, r.direct, r.name, r.translations, r.scheduled_start, r.locality, r.city, r.preferred_language
  from recipients r
  join claimed c on c.key = 'LEAD:' || r.id || ':' || r.priest;
$$;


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
    and not public.priest_on_leave(pr.id, b.scheduled_start, b.scheduled_end)
    and not exists (select 1 from public.booking_declines d where d.booking_id = b.id and d.priest_id = pr.id)
    and (b.requested_priest_id = pr.id
         or (st_dwithin(pr.base_location, bp.location, pr.service_radius_km * 1000.0)
             and (cardinality(pr.specializations) = 0 or po.slug = any (pr.specializations))));
$$;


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
           (p.is_available and not public.priest_on_leave(p.id, v_b.scheduled_start, v_b.scheduled_end)) as c_available,  -- on leave counts as away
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

