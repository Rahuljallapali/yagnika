-- =====================================================================================
-- Razorpay on/off switch + mobile-number (SMS OTP) sign-in
--
--  * platform_settings.razorpay_enabled — Admin can switch Razorpay off (e.g. while the account
--    is still in TEST mode, where fake test payments would confirm real bookings). Customers then
--    see only "Pay by UPI"; create-payment refuses Razorpay with RAZORPAY_DISABLED. At least one
--    payment method must stay on.
--  * platform_settings.sms_login_enabled — shows the "Mobile number" tab on the sign-in screens.
--    Keep it off until the SMS provider (MSG91 + DLT) is live and the Send-SMS hook is set up in
--    Supabase, otherwise customers would only see "SMS unavailable".
--  * Phone numbers from SMS sign-in are saved to profiles.phone as the 10-digit national number
--    (auth stores 91XXXXXXXXXX), on sign-up and when a number is changed/verified later.
-- =====================================================================================

alter table public.platform_settings
  add column razorpay_enabled  boolean not null default true,
  add column sms_login_enabled boolean not null default false;

alter table public.platform_settings
  add constraint platform_settings_payment_method check (razorpay_enabled or upi_enabled);

comment on column public.platform_settings.razorpay_enabled is 'Offer Razorpay checkout. Off → only Pay by UPI (manual verification).';
comment on column public.platform_settings.sms_login_enabled is 'Show "sign in with mobile number" (needs the Send-SMS hook / provider live).';

-- 10-digit Indian mobile from any spelling (+91 98450 12345, 919845012345, 09845012345 …);
-- anything else is kept as digits (or null when empty).
create or replace function public.national_mobile(p text)
returns text language sql immutable set search_path = public as $$
  select case
           when d ~ '^(91|0)?[6-9][0-9]{9}$' then right(d, 10)
           else nullif(d, '')
         end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) s
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, phone, full_name, avatar_url)
  values (
    new.id,
    new.email,
    public.national_mobile(new.phone),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- A number added / changed later (phone change OTP) is copied to the profile too.
create or replace function public.sync_profile_phone()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.phone is distinct from old.phone and coalesce(new.phone, '') <> '' then
    update public.profiles set phone = public.national_mobile(new.phone) where id = new.id;
  end if;
  return new;
end $$;

revoke all on function public.sync_profile_phone() from public, anon, authenticated;

create trigger on_auth_user_phone_changed
  after update of phone on auth.users
  for each row execute function public.sync_profile_phone();

-- Earlier phone sign-ups (if any) stored 91XXXXXXXXXX
update public.profiles set phone = public.national_mobile(phone) where phone ~ '^\+?91[6-9][0-9]{9}$';
