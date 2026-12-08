-- =====================================================================================
-- Admin reports
--  * admin_business_report : Yagnika's bookings & earnings per day / week / month (IST)
--  * admin_pooja_report    : bookings & earnings per pooja for a date range
--  * admin_priest_report   : every Pandit's work and earnings for a date range (+ all-time balance)
--  * Admin can read booking_declines (a Pandit's declined / released bookings) for history pages
--
-- Yagnika's earnings = platform fees (completed bookings) + Samagri sales (kits on completed
-- bookings + paid delivery orders) + delivery fees + Pandit joining fees − discounts given.
-- Dakshina and tips belong to the Pandits and are reported separately. Samagri is gross sales
-- (purchase cost isn't tracked).
-- =====================================================================================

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
    select (b.completed_at at time zone 'Asia/Kolkata')::date, 0, 1, 0, b.dakshina_amount, b.tip_amount, b.platform_fee, b.samagri_amount, 0, 0, b.discount_amount, 0, 0, 0, 0, 0, 0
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
         coalesce(sum(b.platform_fee + b.samagri_amount - b.discount_amount)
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
    (select coalesce(sum(b.dakshina_amount), 0)::integer from public.bookings b where b.priest_id = p.id and b.status = 'COMPLETED'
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

-- Admin can read declined / released bookings (Pandit history)
create policy booking_declines_admin on public.booking_declines for select to authenticated using (public.is_admin());
grant select on public.booking_declines to authenticated;

revoke execute on function public.admin_business_report(date, date, text) from anon;
revoke execute on function public.admin_pooja_report(date, date) from anon;
revoke execute on function public.admin_priest_report(date, date) from anon;

-- -------------------------------------------------------------------------------------
-- Contact privacy for history: a Pandit keeps the devotee's exact address (and map point) for
-- 7 days after the pooja is completed (follow-ups), then only the locality / city / pincode.
-- -------------------------------------------------------------------------------------
create or replace function public.booking_contact(p_booking_id uuid)
returns table (
  counterparty text, name text, phone text, address_line text, locality text, city text, pincode text,
  lat double precision, lng double precision
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_b public.bookings; v_full boolean;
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
    v_full := v_b.status <> 'COMPLETED' or coalesce(v_b.completed_at, now()) > now() - interval '7 days';
    return query
      select 'DEVOTEE'::text, bp.contact_name, null::text,
             case when v_full then bp.address_line end, v_b.locality, v_b.city, v_b.pincode,
             case when v_full then bp.lat end, case when v_full then bp.lng end
      from public.booking_private bp where bp.booking_id = v_b.id;
  else
    raise exception 'FORBIDDEN';
  end if;
end $$;
