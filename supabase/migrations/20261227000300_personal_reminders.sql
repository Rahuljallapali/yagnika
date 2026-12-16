-- =====================================================================================
-- Personal reminders.
--   reminder_hour       IST hour (5..21) for family dates, the day before a pooja, and tomorrow's
--                       festivals / vratams / tithis (default 8 AM, as before)
--   janma_nakshatra     birth star 1..27: a note the day before it comes round each month
--   morning_panchangam  today's tithi, nakshatra and Rahu Kaalam at 6 AM
--   japa_reminder_hour  IST hour (4..22) for a daily japa reminder, null = off
-- The once-a-day 8 AM job becomes an hourly one that serves whoever chose that hour.
-- =====================================================================================
alter table public.profiles
  add column reminder_hour smallint not null default 8 check (reminder_hour between 5 and 21),
  add column janma_nakshatra smallint check (janma_nakshatra between 1 and 27),
  add column morning_panchangam boolean not null default false,
  add column japa_reminder_hour smallint check (japa_reminder_hour between 4 and 22);
grant update (reminder_hour, janma_nakshatra, morning_panchangam, japa_reminder_hour) on public.profiles to authenticated;

create index profiles_reminder_hour_idx on public.profiles (reminder_hour);
create index profiles_japa_hour_idx on public.profiles (japa_reminder_hour) where japa_reminder_hour is not null;

-- Tomorrow's bookings, for the people whose reminder hour it is.
drop function public.claim_booking_reminders(date);
create function public.claim_booking_reminders(p_day date, p_hour integer)
returns table (
  user_id uuid, role text, booking_id uuid, booking_code text, pooja_name text, pooja_translations jsonb,
  scheduled_start timestamptz, locality text, city text, other_name text,
  email text, locale text, reminder_emails boolean
) language sql security definer set search_path = public as $$
  with due as (
    select b.*, po.name as pooja_name, po.translations as pooja_translations
    from public.bookings b
    join public.poojas po on po.id = b.pooja_id
    where b.status in ('ACCEPTED', 'PRIEST_EN_ROUTE')
      and b.priest_id is not null
      and (b.scheduled_start at time zone 'Asia/Kolkata')::date = p_day
  ),
  recipients as (
    select r.* from (
      select d.id, d.user_id as uid, 'USER'::text as role, d.priest_id as other from due d
      union all
      select d.id, d.priest_id, 'PRIEST', d.user_id from due d
    ) r
    join public.profiles pf on pf.id = r.uid
    where pf.reminder_hour = p_hour and not pf.is_blocked
  ),
  claimed as (
    insert into public.notification_log (key)
    select 'BOOKING:' || id || ':' || uid || ':' || p_day from recipients
    on conflict (key) do nothing
    returning key
  )
  select r.uid, r.role, d.id, d.booking_code, d.pooja_name, d.pooja_translations, d.scheduled_start,
         d.locality, d.city, op.full_name, pf.email, pf.preferred_language, pf.reminder_emails
  from recipients r
  join claimed c on c.key = 'BOOKING:' || r.id || ':' || r.uid || ':' || p_day
  join due d on d.id = r.id
  join public.profiles pf on pf.id = r.uid
  left join public.profiles op on op.id = r.other;
$$;
revoke all on function public.claim_booking_reminders(date, integer) from public, anon, authenticated;
grant execute on function public.claim_booking_reminders(date, integer) to service_role;

-- Hourly at :30 UTC = the top of each IST hour.
insert into public.notify_runs (job) values ('hourly') on conflict (job) do nothing;
select cron.unschedule('yagnika-daily-reminders');
select cron.schedule(
  'yagnika-hourly-reminders', '30 * * * *',
  $$ select net.http_post(url := 'https://www.yagnika.co.in/api/notify/hourly', body := '{}'::jsonb, timeout_milliseconds := 60000) $$
);
