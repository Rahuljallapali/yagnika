-- =====================================================================================
-- Yagnika — core schema
-- Profiles · Priests · Poojas · Samagri · Bookings · Payments · Reviews · Messages
-- PostGIS geospatial matching, booking lifecycle RPCs, RLS, storage policies.
-- =====================================================================================

create extension if not exists postgis with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- -------------------------------------------------------------------------------------
-- Enums
-- -------------------------------------------------------------------------------------
create type public.user_role as enum ('USER', 'PRIEST', 'ADMIN');
create type public.verification_status as enum ('PENDING', 'APPROVED', 'REJECTED');
create type public.booking_status as enum ('PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
create type public.samagri_option as enum ('SELF', 'KIT');
create type public.payment_option as enum ('ADVANCE', 'PAY_AFTER');
create type public.booking_payment_status as enum ('UNPAID', 'ADVANCE_PAID', 'PAID');
create type public.assignment_mode as enum ('AUTO', 'MANUAL');
create type public.payment_purpose as enum ('PRIEST_ONBOARDING', 'BOOKING_ADVANCE', 'BOOKING_BALANCE', 'DAKSHINA_TIP');
create type public.payment_status as enum ('CREATED', 'CAPTURED', 'FAILED', 'REFUNDED');
create type public.payment_method as enum ('RAZORPAY', 'CASH');

-- -------------------------------------------------------------------------------------
-- Generic helpers
-- -------------------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- -------------------------------------------------------------------------------------
-- Profiles
-- -------------------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  role        public.user_role,
  full_name   text,
  email       text,
  phone       text,
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, phone, full_name, avatar_url)
  values (
    new.id,
    new.email,
    nullif(new.phone, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'ADMIN');
$$;

create or replace function public.my_role()
returns public.user_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid();
$$;

-- -------------------------------------------------------------------------------------
-- Platform settings (single row)
-- -------------------------------------------------------------------------------------
create table public.platform_settings (
  id                     smallint primary key default 1 check (id = 1),
  priest_onboarding_fee  integer not null default 499 check (priest_onboarding_fee >= 1),
  platform_fee           integer not null default 49 check (platform_fee >= 0),
  advance_percent        integer not null default 20 check (advance_percent between 1 and 100),
  min_advance            integer not null default 251 check (min_advance >= 1),
  updated_at             timestamptz not null default now()
);
create trigger platform_settings_touch before update on public.platform_settings for each row execute function public.touch_updated_at();
insert into public.platform_settings (id) values (1) on conflict do nothing;

-- -------------------------------------------------------------------------------------
-- Catalog: categories, poojas, samagri
-- -------------------------------------------------------------------------------------
create table public.pooja_categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name        text not null,
  description text,
  sort_order  integer not null default 0
);

create table public.poojas (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name               text not null,
  name_sanskrit      text,
  category_id        uuid not null references public.pooja_categories (id) on delete restrict,
  deity              text not null,
  occasions          text[] not null default '{}',
  short_description  text not null,
  description        text not null,
  significance       text,
  duration_minutes   integer not null check (duration_minutes between 15 and 720),
  base_dakshina      integer not null check (base_dakshina > 0),
  samagri_kit_price  integer not null default 0 check (samagri_kit_price >= 0),
  image_url          text,
  is_active          boolean not null default true,
  sort_order         integer not null default 0,
  created_at         timestamptz not null default now()
);
create index poojas_category_idx on public.poojas (category_id);

create table public.samagri_items (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name        text not null,
  name_hindi  text,
  category    text not null,
  description text
);

create table public.pooja_samagri_map (
  pooja_id         uuid not null references public.poojas (id) on delete cascade,
  samagri_item_id  uuid not null references public.samagri_items (id) on delete restrict,
  quantity         text not null,
  is_optional      boolean not null default false,
  note             text,
  sort_order       integer not null default 0,
  primary key (pooja_id, samagri_item_id)
);

-- -------------------------------------------------------------------------------------
-- Priests
-- -------------------------------------------------------------------------------------
create table public.priests (
  id                   uuid primary key references public.profiles (id) on delete cascade,
  full_name            text not null,
  phone                text not null check (phone ~ '^[6-9][0-9]{9}$'),
  gotra                text,
  vedic_school         text,          -- Pathshala / Gurukula
  vedic_qualification  text,          -- e.g. "Krishna Yajurveda (Taittiriya), Kramanta"
  languages            text[] not null default '{}',
  specializations      text[] not null default '{}',   -- pooja slugs; empty = performs all
  years_experience     integer not null default 0 check (years_experience between 0 and 80),
  bio                  text,
  base_city            text not null,
  base_lat             double precision not null check (base_lat between -90 and 90),
  base_lng             double precision not null check (base_lng between -180 and 180),
  base_location        extensions.geography(Point, 4326)
                         generated always as (extensions.st_setsrid(extensions.st_makepoint(base_lng, base_lat), 4326)::extensions.geography) stored,
  service_radius_km    integer not null default 15 check (service_radius_km between 1 and 200),
  id_proof_path        text,
  verification_status  public.verification_status not null default 'PENDING',
  verification_notes   text,
  verified_at          timestamptz,
  is_verified_paid     boolean not null default false,
  paid_at              timestamptz,
  is_available         boolean not null default true,
  rating_avg           numeric(3, 2) not null default 0,
  rating_count         integer not null default 0,
  completed_count      integer not null default 0,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index priests_location_idx on public.priests using gist (base_location);
create index priests_active_idx on public.priests (is_verified_paid, verification_status, is_available);
create trigger priests_touch before update on public.priests for each row execute function public.touch_updated_at();

create or replace function public.is_active_priest(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.priests
    where id = p_id and is_verified_paid and verification_status = 'APPROVED'
  );
$$;

-- Public projection: safe columns only, active priests only.
create view public.priest_directory as
select p.id, p.full_name, pr.avatar_url, p.gotra, p.vedic_school, p.vedic_qualification,
       p.languages, p.specializations, p.years_experience, p.bio, p.base_city,
       p.service_radius_km, p.rating_avg, p.rating_count, p.completed_count
from public.priests p
join public.profiles pr on pr.id = p.id
where p.is_verified_paid and p.verification_status = 'APPROVED';

-- -------------------------------------------------------------------------------------
-- Saved addresses
-- -------------------------------------------------------------------------------------
create table public.addresses (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  label          text not null default 'Home',
  contact_name   text not null,
  contact_phone  text not null check (contact_phone ~ '^[6-9][0-9]{9}$'),
  address_line   text not null,
  locality       text not null,
  city           text not null,
  pincode        text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  lat            double precision not null check (lat between -90 and 90),
  lng            double precision not null check (lng between -180 and 180),
  is_default     boolean not null default false,
  created_at     timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);

-- -------------------------------------------------------------------------------------
-- Bookings (+ private contact data, OTP, declines)
-- -------------------------------------------------------------------------------------
create table public.bookings (
  id                   uuid primary key default gen_random_uuid(),
  booking_code         text not null unique,
  user_id              uuid not null references public.profiles (id) on delete restrict,
  pooja_id             uuid not null references public.poojas (id) on delete restrict,
  requested_priest_id  uuid references public.priests (id) on delete set null,
  requested_at         timestamptz,   -- a direct request opens to all nearby priests after 30 min unanswered
  priest_id            uuid references public.priests (id) on delete set null,
  assignment_mode      public.assignment_mode not null,
  status               public.booking_status not null default 'PENDING',
  scheduled_start      timestamptz not null,
  scheduled_end        timestamptz not null,
  muhurat_label        text not null,
  samagri_option       public.samagri_option not null,
  dakshina_amount      integer not null,
  samagri_amount       integer not null,
  platform_fee         integer not null,
  total_amount         integer not null,
  payment_option       public.payment_option not null,
  advance_amount       integer not null default 0,
  amount_paid          integer not null default 0,
  tip_amount           integer not null default 0,
  payment_status       public.booking_payment_status not null default 'UNPAID',
  locality             text not null,
  city                 text not null,
  pincode              text not null,
  notes                text,
  accepted_at          timestamptz,
  en_route_at          timestamptz,
  started_at           timestamptz,
  completed_at         timestamptz,
  cancelled_at         timestamptz,
  cancel_reason        text,
  cancelled_by         uuid,
  refunded_at          timestamptz,   -- set by admin_mark_refunded() once the refund is issued in Razorpay
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  check (scheduled_end > scheduled_start)
);
create index bookings_user_idx on public.bookings (user_id, created_at desc);
create index bookings_priest_idx on public.bookings (priest_id, scheduled_start);
create index bookings_open_idx on public.bookings (status, scheduled_start) where priest_id is null;
create trigger bookings_touch before update on public.bookings for each row execute function public.touch_updated_at();

-- Exact address + phone: never exposed through leads, only via booking_contact() after acceptance.
create table public.booking_private (
  booking_id     uuid primary key references public.bookings (id) on delete cascade,
  contact_name   text not null,
  contact_phone  text not null,
  address_line   text not null,
  lat            double precision not null,
  lng            double precision not null,
  location       extensions.geography(Point, 4326)
                   generated always as (extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography) stored
);
create index booking_private_location_idx on public.booking_private using gist (location);

create table public.booking_otps (
  booking_id       uuid primary key references public.bookings (id) on delete cascade,
  otp              text not null check (otp ~ '^[0-9]{4}$'),
  failed_attempts  integer not null default 0,
  updated_at       timestamptz not null default now()
);

create table public.booking_declines (
  booking_id  uuid not null references public.bookings (id) on delete cascade,
  priest_id   uuid not null references public.priests (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (booking_id, priest_id)
);

-- Content-free change feed so priests get realtime "new lead" signals without row access.
create table public.lead_pings (
  id          bigint generated always as identity primary key,
  booking_id  uuid not null,
  created_at  timestamptz not null default now()
);
create index lead_pings_created_idx on public.lead_pings (created_at);

-- -------------------------------------------------------------------------------------
-- Payments, reviews, messages
-- -------------------------------------------------------------------------------------
create table public.payments (
  id                        uuid primary key default gen_random_uuid(),
  user_id                   uuid not null references public.profiles (id) on delete restrict,
  booking_id                uuid references public.bookings (id) on delete set null,
  purpose                   public.payment_purpose not null,
  method                    public.payment_method not null default 'RAZORPAY',
  amount_paise              integer not null check (amount_paise > 0),
  currency                  text not null default 'INR',
  status                    public.payment_status not null default 'CREATED',
  razorpay_order_id         text unique,
  razorpay_payment_link_id  text unique,
  razorpay_payment_id       text unique,
  raw_event                 jsonb,
  created_at                timestamptz not null default now(),
  captured_at               timestamptz
);
create index payments_user_idx on public.payments (user_id, created_at desc);
create index payments_booking_idx on public.payments (booking_id);

create table public.reviews (
  id             uuid primary key default gen_random_uuid(),
  booking_id     uuid not null unique references public.bookings (id) on delete cascade,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  priest_id      uuid not null references public.priests (id) on delete cascade,
  reviewer_name  text not null,
  rating         smallint not null check (rating between 1 and 5),
  comment        text check (char_length(comment) <= 1000),
  created_at     timestamptz not null default now()
);
create index reviews_priest_idx on public.reviews (priest_id, created_at desc);

create table public.messages (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null references public.bookings (id) on delete cascade,
  sender_id   uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now()
);
create index messages_booking_idx on public.messages (booking_id, created_at);

-- =====================================================================================
-- Triggers
-- =====================================================================================

-- Emit a lead ping whenever a booking's lead-visibility could have changed.
create or replace function public.emit_lead_ping()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT'
     or new.status is distinct from old.status
     or new.payment_status is distinct from old.payment_status
     or new.requested_priest_id is distinct from old.requested_priest_id
     or new.priest_id is distinct from old.priest_id then
    insert into public.lead_pings (booking_id) values (new.id);
    delete from public.lead_pings where created_at < now() - interval '1 day';
  end if;
  return new;
end $$;
create trigger bookings_lead_ping after insert or update on public.bookings for each row execute function public.emit_lead_ping();

-- Keep priest rating aggregates in sync.
create or replace function public.refresh_priest_rating()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.priests p
     set rating_avg = coalesce((select round(avg(rating)::numeric, 2) from public.reviews r where r.priest_id = p.id), 0),
         rating_count = (select count(*) from public.reviews r where r.priest_id = p.id)
   where p.id = coalesce(new.priest_id, old.priest_id);
  return null;
end $$;
create trigger reviews_rating after insert or update or delete on public.reviews for each row execute function public.refresh_priest_rating();

-- =====================================================================================
-- RPCs — onboarding
-- =====================================================================================

create or replace function public.set_my_role(p_role public.user_role)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare
  v_profile public.profiles;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_role not in ('USER', 'PRIEST') then raise exception 'INVALID_ROLE'; end if;
  select * into v_profile from public.profiles where id = auth.uid() for update;
  if v_profile.role is not null and v_profile.role <> p_role then raise exception 'ROLE_ALREADY_SET'; end if;
  update public.profiles set role = p_role where id = auth.uid() returning * into v_profile;
  return v_profile;
end $$;

create or replace function public.upsert_my_priest_profile(
  p_full_name            text,
  p_phone                text,
  p_gotra                text,
  p_vedic_school         text,
  p_vedic_qualification  text,
  p_languages            text[],
  p_specializations      text[],
  p_years_experience     integer,
  p_bio                  text,
  p_base_city            text,
  p_lat                  double precision,
  p_lng                  double precision,
  p_service_radius_km    integer,
  p_id_proof_path        text
) returns public.priests language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_phone text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  v_row public.priests;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if public.my_role() is distinct from 'PRIEST' then raise exception 'NOT_A_PRIEST'; end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then raise exception 'INVALID_PHONE'; end if;
  if p_service_radius_km is null or p_service_radius_km not between 1 and 200 then raise exception 'INVALID_RADIUS'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'INVALID_LOCATION'; end if;
  if p_id_proof_path is not null and split_part(p_id_proof_path, '/', 1) <> v_uid::text then raise exception 'FORBIDDEN'; end if;

  insert into public.priests as pr (
    id, full_name, phone, gotra, vedic_school, vedic_qualification, languages, specializations,
    years_experience, bio, base_city, base_lat, base_lng, service_radius_km, id_proof_path
  ) values (
    v_uid, trim(p_full_name), v_phone, nullif(trim(p_gotra), ''), nullif(trim(p_vedic_school), ''),
    nullif(trim(p_vedic_qualification), ''), coalesce(p_languages, '{}'), coalesce(p_specializations, '{}'),
    coalesce(p_years_experience, 0), nullif(trim(p_bio), ''), trim(p_base_city), p_lat, p_lng,
    p_service_radius_km, p_id_proof_path
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    phone = excluded.phone,
    gotra = excluded.gotra,
    vedic_school = excluded.vedic_school,
    vedic_qualification = excluded.vedic_qualification,
    languages = excluded.languages,
    specializations = excluded.specializations,
    years_experience = excluded.years_experience,
    bio = excluded.bio,
    base_city = excluded.base_city,
    base_lat = excluded.base_lat,
    base_lng = excluded.base_lng,
    service_radius_km = excluded.service_radius_km,
    id_proof_path = coalesce(excluded.id_proof_path, pr.id_proof_path),
    -- a re-upload after rejection goes back into the review queue
    verification_status = case
      when pr.verification_status = 'REJECTED' and excluded.id_proof_path is not null
           and excluded.id_proof_path is distinct from pr.id_proof_path then 'PENDING'::public.verification_status
      else pr.verification_status end,
    verification_notes = case
      when pr.verification_status = 'REJECTED' and excluded.id_proof_path is not null
           and excluded.id_proof_path is distinct from pr.id_proof_path then null
      else pr.verification_notes end
  returning * into v_row;

  update public.profiles set full_name = coalesce(full_name, trim(p_full_name)), phone = coalesce(phone, v_phone) where id = v_uid;
  return v_row;
end $$;

create or replace function public.set_priest_availability(p_available boolean)
returns public.priests language plpgsql security definer set search_path = public as $$
declare v_row public.priests;
begin
  update public.priests set is_available = p_available where id = auth.uid() returning * into v_row;
  if v_row.id is null then raise exception 'PRIEST_PROFILE_MISSING'; end if;
  return v_row;
end $$;

-- =====================================================================================
-- RPCs — discovery (PostGIS)
-- =====================================================================================

create or replace function public.nearby_priests(
  p_lat         double precision,
  p_lng         double precision,
  p_pooja_slug  text default null,
  p_limit       integer default 30
) returns table (
  id uuid, full_name text, avatar_url text, gotra text, vedic_school text, vedic_qualification text,
  languages text[], specializations text[], years_experience integer, bio text, base_city text,
  service_radius_km integer, rating_avg numeric, rating_count integer, completed_count integer,
  distance_km double precision
) language sql stable security definer set search_path = public, extensions as $$
  with origin as (
    select st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography as g
  )
  select p.id, p.full_name, pr.avatar_url, p.gotra, p.vedic_school, p.vedic_qualification,
         p.languages, p.specializations, p.years_experience, p.bio, p.base_city,
         p.service_radius_km, p.rating_avg, p.rating_count, p.completed_count,
         round((st_distance(p.base_location, o.g) / 1000.0)::numeric, 1)::double precision as distance_km
  from public.priests p
  join public.profiles pr on pr.id = p.id
  cross join origin o
  where p.is_verified_paid
    and p.verification_status = 'APPROVED'
    and p.is_available
    and st_dwithin(p.base_location, o.g, p.service_radius_km * 1000.0)
    and (p_pooja_slug is null or cardinality(p.specializations) = 0 or p_pooja_slug = any (p.specializations))
  order by p.rating_avg desc, p.rating_count desc, distance_km asc
  limit greatest(1, least(coalesce(p_limit, 30), 100));
$$;

-- Picks the best available priest for a booking (internal; not callable by clients).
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

-- =====================================================================================
-- RPCs — devotee booking
-- =====================================================================================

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
  p_notes            text default null
) returns public.bookings language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid();
  v_pooja public.poojas;
  v_settings public.platform_settings;
  v_phone text := right(regexp_replace(coalesce(p_contact_phone, ''), '\D', '', 'g'), 10);
  v_samagri integer;
  v_total integer;
  v_advance integer;
  v_booking public.bookings;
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

  -- Server-side pricing (mirrors packages/shared/src/pricing.ts)
  select * into v_settings from public.platform_settings where id = 1;
  v_samagri := case when p_samagri_option = 'KIT' then v_pooja.samagri_kit_price else 0 end;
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

  if p_assignment_mode = 'AUTO' then
    perform public.assign_best_priest(v_booking.id);
  end if;

  select * into v_booking from public.bookings where id = v_booking.id;
  return v_booking;
end $$;

create or replace function public.cancel_booking(p_booking_id uuid, p_reason text default null)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.user_id <> auth.uid() and not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if v_b.status not in ('PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE') then raise exception 'INVALID_STATUS'; end if;
  update public.bookings
     set status = 'CANCELLED', cancelled_at = now(), cancelled_by = auth.uid(),
         cancel_reason = nullif(left(trim(coalesce(p_reason, '')), 500), '')
   where id = p_booking_id returning * into v_b;
  return v_b;
end $$;

create or replace function public.regenerate_booking_otp(p_booking_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_otp text;
begin
  select * into v_b from public.bookings where id = p_booking_id;
  if v_b.id is null or v_b.user_id <> auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_b.status not in ('PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE') then raise exception 'INVALID_STATUS'; end if;
  v_otp := lpad((floor(random() * 10000))::integer::text, 4, '0');
  update public.booking_otps set otp = v_otp, failed_attempts = 0, updated_at = now() where booking_id = p_booking_id;
  return v_otp;
end $$;

create or replace function public.submit_review(p_booking_id uuid, p_rating integer, p_comment text default null)
returns public.reviews language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_r public.reviews; v_name text;
begin
  select * into v_b from public.bookings where id = p_booking_id;
  if v_b.id is null or v_b.user_id <> auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_b.status <> 'COMPLETED' or v_b.priest_id is null then raise exception 'INVALID_STATUS'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'INVALID_RATING'; end if;
  if exists (select 1 from public.reviews where booking_id = p_booking_id) then raise exception 'ALREADY_REVIEWED'; end if;
  select coalesce(nullif(split_part(full_name, ' ', 1), ''), 'Devotee') into v_name from public.profiles where id = auth.uid();
  insert into public.reviews (booking_id, user_id, priest_id, reviewer_name, rating, comment)
  values (p_booking_id, auth.uid(), v_b.priest_id, v_name, p_rating, nullif(left(trim(coalesce(p_comment, '')), 1000), ''))
  returning * into v_r;
  return v_r;
end $$;

-- =====================================================================================
-- RPCs — priest leads & lifecycle
-- =====================================================================================

create or replace function public.nearby_leads()
returns table (
  booking_id uuid, booking_code text, pooja_id uuid, pooja_name text, pooja_slug text, deity text,
  duration_minutes integer, scheduled_start timestamptz, scheduled_end timestamptz, muhurat_label text,
  samagri_option public.samagri_option, dakshina_amount integer, samagri_amount integer, total_amount integer,
  payment_option public.payment_option, payment_status public.booking_payment_status,
  locality text, city text, pincode text, distance_km double precision, is_direct_request boolean,
  created_at timestamptz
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
         b.created_at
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

create or replace function public.decline_booking(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_b public.bookings;
begin
  if not exists (select 1 from public.priests where id = auth.uid()) then raise exception 'NOT_A_PRIEST'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.status <> 'PENDING' or v_b.priest_id is not null then raise exception 'BOOKING_NOT_AVAILABLE'; end if;
  insert into public.booking_declines (booking_id, priest_id) values (p_booking_id, auth.uid()) on conflict do nothing;
  if v_b.requested_priest_id = auth.uid() then
    perform public.assign_best_priest(p_booking_id);
  end if;
end $$;

-- Priest backs out after accepting (before the ritual starts): the booking re-enters matching.
create or replace function public.release_booking(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_b public.bookings;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.priest_id is distinct from auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_b.status not in ('ACCEPTED', 'PRIEST_EN_ROUTE') then raise exception 'INVALID_STATUS'; end if;
  insert into public.booking_declines (booking_id, priest_id) values (p_booking_id, auth.uid()) on conflict do nothing;
  update public.bookings
     set priest_id = null, requested_priest_id = null, status = 'PENDING', accepted_at = null, en_route_at = null
   where id = p_booking_id;
  perform public.assign_best_priest(p_booking_id);
end $$;

create or replace function public.mark_en_route(p_booking_id uuid)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.priest_id is distinct from auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_b.status <> 'ACCEPTED' then raise exception 'INVALID_STATUS'; end if;
  update public.bookings set status = 'PRIEST_EN_ROUTE', en_route_at = now() where id = p_booking_id returning * into v_b;
  return v_b;
end $$;

-- Returns {"ok":true,"booking":{...}} or {"ok":false,"error":"INVALID_OTP"|"OTP_LOCKED","attempts_left":n}.
-- (A wrong OTP must not raise, otherwise the failed-attempt counter would be rolled back.)
create or replace function public.start_ritual(p_booking_id uuid, p_otp text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_o public.booking_otps;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.priest_id is distinct from auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_b.status not in ('ACCEPTED', 'PRIEST_EN_ROUTE') then raise exception 'INVALID_STATUS'; end if;

  select * into v_o from public.booking_otps where booking_id = p_booking_id for update;
  if v_o.booking_id is null then raise exception 'OTP_MISSING'; end if;
  if v_o.failed_attempts >= 5 then
    return jsonb_build_object('ok', false, 'error', 'OTP_LOCKED', 'attempts_left', 0);
  end if;
  if v_o.otp <> trim(coalesce(p_otp, '')) then
    update public.booking_otps set failed_attempts = failed_attempts + 1, updated_at = now() where booking_id = p_booking_id;
    return jsonb_build_object('ok', false, 'error', case when v_o.failed_attempts + 1 >= 5 then 'OTP_LOCKED' else 'INVALID_OTP' end,
                              'attempts_left', greatest(0, 4 - v_o.failed_attempts));
  end if;

  update public.bookings
     set status = 'IN_PROGRESS', started_at = now(), en_route_at = coalesce(en_route_at, now())
   where id = p_booking_id returning * into v_b;
  return jsonb_build_object('ok', true, 'booking', to_jsonb(v_b));
end $$;

create or replace function public.complete_booking(p_booking_id uuid)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.priest_id is distinct from auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_b.status <> 'IN_PROGRESS' then raise exception 'INVALID_STATUS'; end if;
  update public.bookings set status = 'COMPLETED', completed_at = now() where id = p_booking_id returning * into v_b;
  update public.priests set completed_count = completed_count + 1 where id = v_b.priest_id;
  return v_b;
end $$;

-- Pay-after-pooja collected in cash by the priest.
create or replace function public.record_cash_payment(p_booking_id uuid)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_due integer;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.priest_id is distinct from auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_b.status not in ('IN_PROGRESS', 'COMPLETED') then raise exception 'INVALID_STATUS'; end if;
  v_due := v_b.total_amount - v_b.amount_paid;
  if v_due <= 0 then return v_b; end if;
  insert into public.payments (user_id, booking_id, purpose, method, amount_paise, status, captured_at)
  values (v_b.user_id, v_b.id, 'BOOKING_BALANCE', 'CASH', v_due * 100, 'CAPTURED', now());
  update public.bookings set amount_paid = total_amount, payment_status = 'PAID' where id = p_booking_id returning * into v_b;
  return v_b;
end $$;

-- Contact unlock: the counterparty's phone (and for priests, the exact address) after acceptance.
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
      select 'PRIEST'::text, p.full_name, p.phone, null::text, null::text, p.base_city, null::text,
             null::double precision, null::double precision
      from public.priests p where p.id = v_b.priest_id;
  elsif v_b.priest_id = auth.uid() then
    if not public.is_active_priest(auth.uid()) then raise exception 'PRIEST_NOT_ACTIVE'; end if;
    return query
      select 'DEVOTEE'::text, bp.contact_name, bp.contact_phone, bp.address_line, v_b.locality, v_b.city, v_b.pincode, bp.lat, bp.lng
      from public.booking_private bp where bp.booking_id = v_b.id;
  else
    raise exception 'FORBIDDEN';
  end if;
end $$;

-- =====================================================================================
-- Payments — finalisation (service role only; called by the Razorpay webhook)
-- =====================================================================================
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
           -- the 30-minute direct-request window starts once the lead actually becomes visible
           requested_at = case when status = 'PENDING' and requested_priest_id is not null then now() else requested_at end
     where id = v_p.booking_id;
  elsif v_p.purpose = 'DAKSHINA_TIP' then
    update public.bookings set tip_amount = tip_amount + v_rupees where id = v_p.booking_id;
  end if;
  return v_p;
end $$;

create or replace function public.fail_payment(p_payment_id uuid, p_raw jsonb)
returns void language sql security definer set search_path = public as $$
  update public.payments set status = 'FAILED', raw_event = p_raw where id = p_payment_id and status = 'CREATED';
$$;

-- =====================================================================================
-- Admin RPCs
-- =====================================================================================
create or replace function public.admin_review_priest(p_priest_id uuid, p_status public.verification_status, p_notes text default null)
returns public.priests language plpgsql security definer set search_path = public as $$
declare v_row public.priests;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  update public.priests
     set verification_status = p_status,
         verification_notes = nullif(trim(coalesce(p_notes, '')), ''),
         verified_at = case when p_status = 'APPROVED' then now() else null end
   where id = p_priest_id returning * into v_row;
  if v_row.id is null then raise exception 'PRIEST_PROFILE_MISSING'; end if;
  return v_row;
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
  );
end $$;

-- Admin records that the refund for a cancelled booking was issued (from the Razorpay dashboard).
create or replace function public.admin_mark_refunded(p_booking_id uuid)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.status <> 'CANCELLED' or v_b.amount_paid <= 0 or v_b.refunded_at is not null then raise exception 'INVALID_STATUS'; end if;
  update public.payments set status = 'REFUNDED'
   where booking_id = p_booking_id and status = 'CAPTURED' and purpose in ('BOOKING_ADVANCE', 'BOOKING_BALANCE');
  update public.bookings set refunded_at = now() where id = p_booking_id returning * into v_b;
  return v_b;
end $$;

-- =====================================================================================
-- Row Level Security
-- =====================================================================================
alter table public.profiles          enable row level security;
alter table public.platform_settings enable row level security;
alter table public.pooja_categories  enable row level security;
alter table public.poojas            enable row level security;
alter table public.samagri_items     enable row level security;
alter table public.pooja_samagri_map enable row level security;
alter table public.priests           enable row level security;
alter table public.addresses         enable row level security;
alter table public.bookings          enable row level security;
alter table public.booking_private   enable row level security;
alter table public.booking_otps      enable row level security;
alter table public.booking_declines  enable row level security;
alter table public.lead_pings        enable row level security;
alter table public.payments          enable row level security;
alter table public.reviews           enable row level security;
alter table public.messages          enable row level security;

-- profiles: own row (role column is not client-writable; see grants below)
create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- catalog: world-readable, admin-writable
create policy settings_read on public.platform_settings for select to anon, authenticated using (true);
create policy settings_admin on public.platform_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy categories_read on public.pooja_categories for select to anon, authenticated using (true);
create policy categories_admin on public.pooja_categories for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy poojas_read on public.poojas for select to anon, authenticated using (is_active or public.is_admin());
create policy poojas_admin on public.poojas for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy samagri_read on public.samagri_items for select to anon, authenticated using (true);
create policy samagri_admin on public.samagri_items for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy samagri_map_read on public.pooja_samagri_map for select to anon, authenticated using (true);
create policy samagri_map_admin on public.pooja_samagri_map for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- priests: self + admin; public data flows through priest_directory / nearby_priests; writes via RPC
create policy priests_select on public.priests for select to authenticated using (id = auth.uid() or public.is_admin());

-- addresses: owner
create policy addresses_owner on public.addresses for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- bookings: devotee owner, assigned priest, admin. Writes only via RPCs.
create policy bookings_select on public.bookings for select to authenticated
  using (user_id = auth.uid() or priest_id = auth.uid() or public.is_admin());

create policy booking_private_select on public.booking_private for select to authenticated
  using (public.is_admin() or exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = auth.uid()));

create policy booking_otps_owner on public.booking_otps for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = auth.uid()));

create policy lead_pings_read on public.lead_pings for select to authenticated using (true);

-- payments: owner + admin; priests see tips/payments on their own bookings
create policy payments_select on public.payments for select to authenticated
  using (user_id = auth.uid() or public.is_admin()
         or exists (select 1 from public.bookings b where b.id = booking_id and b.priest_id = auth.uid()));

-- reviews: public read; writes via submit_review()
create policy reviews_read on public.reviews for select to anon, authenticated using (true);

-- messages: booking participants once a priest is assigned
create policy messages_select on public.messages for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = booking_id and (b.user_id = auth.uid() or b.priest_id = auth.uid())));
create policy messages_insert on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.bookings b
      where b.id = booking_id
        and b.priest_id is not null
        and b.status in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS', 'COMPLETED')
        and (b.user_id = auth.uid() or b.priest_id = auth.uid())
    )
  );

-- =====================================================================================
-- Grants
-- =====================================================================================
-- Role, verification and payment flags can never be written directly by clients.
revoke update on public.profiles from anon, authenticated;
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;

revoke insert, update, delete on public.priests, public.bookings, public.booking_private, public.booking_otps,
  public.booking_declines, public.payments, public.reviews, public.lead_pings from anon, authenticated;

grant select on public.priest_directory to anon, authenticated;

-- Internal functions: service role / definer-only
revoke execute on function public.assign_best_priest(uuid) from public, anon, authenticated;
revoke execute on function public.finalize_payment(uuid, text, integer, jsonb) from public, anon, authenticated;
revoke execute on function public.fail_payment(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.finalize_payment(uuid, text, integer, jsonb) to service_role;
grant execute on function public.fail_payment(uuid, jsonb) to service_role;

-- Authenticated-only RPCs
revoke execute on function public.set_my_role(public.user_role) from anon;
revoke execute on function public.upsert_my_priest_profile(text, text, text, text, text, text[], text[], integer, text, text, double precision, double precision, integer, text) from anon;
revoke execute on function public.set_priest_availability(boolean) from anon;
revoke execute on function public.create_booking(uuid, timestamptz, text, public.samagri_option, public.payment_option, public.assignment_mode, uuid, text, text, text, text, text, text, double precision, double precision, text) from anon;
revoke execute on function public.cancel_booking(uuid, text) from anon;
revoke execute on function public.regenerate_booking_otp(uuid) from anon;
revoke execute on function public.submit_review(uuid, integer, text) from anon;
revoke execute on function public.nearby_leads() from anon;
revoke execute on function public.accept_booking(uuid) from anon;
revoke execute on function public.decline_booking(uuid) from anon;
revoke execute on function public.release_booking(uuid) from anon;
revoke execute on function public.mark_en_route(uuid) from anon;
revoke execute on function public.start_ritual(uuid, text) from anon;
revoke execute on function public.complete_booking(uuid) from anon;
revoke execute on function public.record_cash_payment(uuid) from anon;
revoke execute on function public.booking_contact(uuid) from anon;
revoke execute on function public.admin_review_priest(uuid, public.verification_status, text) from anon;
revoke execute on function public.admin_dashboard_stats() from anon;
revoke execute on function public.admin_mark_refunded(uuid) from anon;

-- =====================================================================================
-- Realtime
-- =====================================================================================
alter publication supabase_realtime add table public.bookings, public.messages, public.payments, public.priests, public.lead_pings, public.booking_otps;

-- =====================================================================================
-- Storage: private ID-proof bucket
-- =====================================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('priest-documents', 'priest-documents', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "priest docs: owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'priest-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "priest docs: owner update" on storage.objects for update to authenticated
  using (bucket_id = 'priest-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "priest docs: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'priest-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "priest docs: owner or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'priest-documents' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
