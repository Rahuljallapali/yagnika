-- =====================================================================================
-- Notifications: app + browser push (Firebase Cloud Messaging) and reminder emails (Brevo).
--
-- * push_tokens       — one row per app install / browser, registered by the signed-in user.
-- * notification_log  — a key per message already sent, so a reminder never goes out twice.
-- * claim_* functions — pick what is due and claim it in one step (service role only).
-- * pg_cron + pg_net  — call the website's /api/notify/* routes: daily at 08:00 IST for
--                       reminders, every 5 minutes for new-job alerts. The routes are public but
--                       idempotent and rate-limited (claim_notify_run), so no shared secret.
-- =====================================================================================

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

-- -------------------------------------------------------------------------------------
-- Preferences
-- -------------------------------------------------------------------------------------
alter table public.profiles
  add column reminder_emails boolean not null default true,
  add column festival_push   boolean not null default true;
grant update (reminder_emails, festival_push) on public.profiles to authenticated;

-- -------------------------------------------------------------------------------------
-- Device / browser tokens
-- -------------------------------------------------------------------------------------
create table public.push_tokens (
  token         text primary key check (char_length(token) between 20 and 4096),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  platform      text not null check (platform in ('android', 'ios', 'web')),
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;
create policy push_tokens_owner_read on public.push_tokens for select to authenticated using (user_id = auth.uid());
grant select on public.push_tokens to authenticated;

-- A token belongs to whoever registered it last (a shared phone or browser changes hands).
create or replace function public.register_push_token(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  insert into public.push_tokens (token, user_id, platform)
  values (p_token, v_uid, p_platform)
  on conflict (token) do update set user_id = v_uid, platform = excluded.platform, last_seen_at = now();
  -- Keep each person's 10 most recent devices.
  delete from public.push_tokens
  where user_id = v_uid
    and token not in (select token from public.push_tokens where user_id = v_uid order by last_seen_at desc limit 10);
end $$;

create or replace function public.unregister_push_token(p_token text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;

revoke all on function public.register_push_token(text, text), public.unregister_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text), public.unregister_push_token(text) to authenticated;

-- -------------------------------------------------------------------------------------
-- Send log + run guard (server only: RLS on, no policies, no grants)
-- -------------------------------------------------------------------------------------
create table public.notification_log (
  key         text primary key,
  created_at  timestamptz not null default now()
);
alter table public.notification_log enable row level security;
revoke all on public.notification_log from anon, authenticated;
create index notification_log_created_idx on public.notification_log (created_at);

create table public.notify_runs (
  job       text primary key,
  last_run  timestamptz not null default 'epoch'
);
alter table public.notify_runs enable row level security;
revoke all on public.notify_runs from anon, authenticated;
insert into public.notify_runs (job) values ('daily'), ('leads');

-- True (and the run is recorded) only if the job has not run within p_min_gap.
create or replace function public.claim_notify_run(p_job text, p_min_gap interval)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.notify_runs set last_run = now() where job = p_job and last_run < now() - p_min_gap;
  return found;
end $$;

-- Claims the given keys; returns the ones not sent before.
create or replace function public.claim_notification_keys(p_keys text[])
returns setof text language sql security definer set search_path = public as $$
  insert into public.notification_log (key)
  select distinct k from unnest(p_keys) k
  on conflict (key) do nothing
  returning key;
$$;

-- -------------------------------------------------------------------------------------
-- New-job alerts: every active Pandit who can now see an open lead and has not been told.
-- Mirrors the conditions of nearby_leads().
-- -------------------------------------------------------------------------------------
create or replace function public.claim_lead_alerts()
returns table (
  priest_id uuid, booking_id uuid, is_direct boolean, pooja_name text, pooja_translations jsonb,
  scheduled_start timestamptz, locality text, city text, locale text
) language sql security definer set search_path = public, extensions as $$
  with open_leads as (
    select b.id, b.user_id, b.requested_priest_id, b.requested_at, b.scheduled_start, b.locality, b.city,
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

-- -------------------------------------------------------------------------------------
-- Day-before booking reminders for the devotee and the Pandit (p_day = the pooja's IST date).
-- -------------------------------------------------------------------------------------
create or replace function public.claim_booking_reminders(p_day date)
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
    select d.id, d.user_id as uid, 'USER'::text as role, d.priest_id as other from due d
    union all
    select d.id, d.priest_id, 'PRIEST', d.user_id from due d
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
  left join public.profiles op on op.id = r.other
  where not pf.is_blocked;
$$;

revoke all on function public.claim_notify_run(text, interval), public.claim_notification_keys(text[]),
  public.claim_lead_alerts(), public.claim_booking_reminders(date) from public, anon, authenticated;
grant execute on function public.claim_notify_run(text, interval), public.claim_notification_keys(text[]),
  public.claim_lead_alerts(), public.claim_booking_reminders(date) to service_role;

-- -------------------------------------------------------------------------------------
-- Schedules (cron times are UTC): 02:30 UTC = 08:00 IST.
-- -------------------------------------------------------------------------------------
select cron.schedule(
  'yagnika-daily-reminders', '30 2 * * *',
  $$ select net.http_post(url := 'https://www.yagnika.co.in/api/notify/daily', body := '{}'::jsonb, timeout_milliseconds := 60000) $$
);
select cron.schedule(
  'yagnika-lead-alerts', '*/5 * * * *',
  $$ select net.http_post(url := 'https://www.yagnika.co.in/api/notify/leads', body := '{}'::jsonb, timeout_milliseconds := 30000) $$
);
