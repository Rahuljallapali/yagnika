-- =====================================================================================
-- Booking-journey notifications (app + browser push).
--
-- Triggers on bookings, messages, samagri orders, support replies, Pandit verification and
-- payouts write rows to an outbox (notification_events). Right after each insert the outbox pings
-- /api/notify/events through pg_net (sent only once the transaction commits), and a five-minute
-- pg_cron job is the fallback. The route claims unsent rows atomically, so each event is sent
-- once however often the route is called.
--
-- The triggers only add rows: they never block or slow the change that fired them.
-- =====================================================================================

create table public.notification_events (
  id          bigserial primary key,
  kind        text not null,
  ref_id      uuid,
  user_id     uuid not null,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  sent_at     timestamptz
);
create index notification_events_unsent_idx on public.notification_events (id) where sent_at is null;
create index notification_events_throttle_idx on public.notification_events (kind, ref_id, user_id, created_at);
alter table public.notification_events enable row level security;
revoke all on public.notification_events from anon, authenticated;

-- One row per recipient; chat and support replies at most one per 2 minutes per conversation.
create or replace function public.queue_notification(p_kind text, p_ref uuid, p_user uuid, p_data jsonb default '{}'::jsonb, p_throttle boolean default false)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null then return; end if;
  if p_throttle and exists (
    select 1 from public.notification_events
    where kind = p_kind and ref_id = p_ref and user_id = p_user and created_at > now() - interval '2 minutes'
  ) then return; end if;
  insert into public.notification_events (kind, ref_id, user_id, data) values (p_kind, p_ref, p_user, coalesce(p_data, '{}'::jsonb));
end $$;
revoke execute on function public.queue_notification(text, uuid, uuid, jsonb, boolean) from public, anon, authenticated;

-- Fast path: ask the site to send right away (pg_net sends after commit).
create or replace function public.notification_events_ping()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    perform net.http_post(url := 'https://www.yagnika.co.in/api/notify/events', body := '{}'::jsonb, timeout_milliseconds := 30000);
  exception when others then
    null; -- the five-minute cron picks it up
  end;
  return null;
end $$;
create trigger notification_events_ping after insert on public.notification_events
  for each statement execute function public.notification_events_ping();

-- ---------------------------------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------------------------------
create or replace function public.bookings_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_actor uuid := auth.uid();
begin
  -- A Pandit took the booking (accepted, or assigned / reassigned by the team).
  if new.status = 'ACCEPTED' and new.priest_id is not null
     and (old.status is distinct from 'ACCEPTED' or old.priest_id is distinct from new.priest_id) then
    perform public.queue_notification('BOOKING_ACCEPTED', new.id, new.user_id);
    if v_actor is distinct from new.priest_id then
      perform public.queue_notification('JOB_ASSIGNED', new.id, new.priest_id);
    end if;
  end if;

  -- The team moved the job away from a Pandit (not the Pandit's own release).
  if old.priest_id is not null and old.priest_id is distinct from new.priest_id
     and v_actor is distinct from old.priest_id and new.status is distinct from 'CANCELLED' then
    perform public.queue_notification('JOB_REMOVED', new.id, old.priest_id);
  end if;

  -- The Pandit dropped out: back to finding one.
  if old.status in ('ACCEPTED', 'PRIEST_EN_ROUTE') and new.status = 'PENDING' then
    perform public.queue_notification('BOOKING_RELEASED', new.id, new.user_id);
  end if;

  if new.status = 'PRIEST_EN_ROUTE' and old.status is distinct from 'PRIEST_EN_ROUTE' then
    perform public.queue_notification('BOOKING_EN_ROUTE', new.id, new.user_id);
  end if;

  if new.status = 'COMPLETED' and old.status is distinct from 'COMPLETED' then
    perform public.queue_notification('BOOKING_COMPLETED', new.id, new.user_id);
  end if;

  if new.status = 'CANCELLED' and old.status is distinct from 'CANCELLED' then
    if new.cancelled_by is distinct from new.user_id then
      perform public.queue_notification('BOOKING_CANCELLED', new.id, new.user_id);
    end if;
    if new.priest_id is not null and new.cancelled_by is distinct from new.priest_id then
      perform public.queue_notification('JOB_CANCELLED', new.id, new.priest_id);
    end if;
  end if;

  if new.refunded_at is not null and old.refunded_at is null then
    perform public.queue_notification('BOOKING_REFUNDED', new.id, new.user_id);
  end if;
  return null;
end $$;
create trigger bookings_notify after update on public.bookings
  for each row execute function public.bookings_notify();

-- ---------------------------------------------------------------------------------------------
-- Chat messages: to the other side of the booking
-- ---------------------------------------------------------------------------------------------
create or replace function public.messages_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_to uuid;
begin
  select * into v_b from public.bookings where id = new.booking_id;
  if v_b.id is null then return null; end if;
  v_to := case when new.sender_id = v_b.user_id then v_b.priest_id
               when new.sender_id = v_b.priest_id then v_b.user_id end;
  if v_to is null then return null; end if;
  perform public.queue_notification(
    'CHAT', new.booking_id, v_to,
    jsonb_build_object('sender', new.sender_id, 'to_priest', v_to = v_b.priest_id, 'body', left(new.body, 160)),
    true);
  return null;
end $$;
create trigger messages_notify after insert on public.messages
  for each row execute function public.messages_notify();

-- ---------------------------------------------------------------------------------------------
-- Samagri orders (the devotee's own cancellation is not announced back to them)
-- ---------------------------------------------------------------------------------------------
create or replace function public.samagri_orders_notify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status
     and new.status in ('PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED')
     and auth.uid() is distinct from new.user_id then
    perform public.queue_notification('ORDER_STATUS', new.id, new.user_id,
      jsonb_build_object('status', new.status, 'code', new.order_code));
  end if;
  return null;
end $$;
create trigger samagri_orders_notify after update of status on public.samagri_orders
  for each row execute function public.samagri_orders_notify();

-- ---------------------------------------------------------------------------------------------
-- Support replies from the team
-- ---------------------------------------------------------------------------------------------
create or replace function public.support_messages_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  if not new.from_admin then return null; end if;
  select user_id into v_user from public.support_threads where id = new.thread_id;
  perform public.queue_notification('SUPPORT_REPLY', new.thread_id, v_user, jsonb_build_object('body', left(new.body, 160)), true);
  return null;
end $$;
create trigger support_messages_notify after insert on public.support_messages
  for each row execute function public.support_messages_notify();

-- ---------------------------------------------------------------------------------------------
-- Pandit verification and payouts
-- ---------------------------------------------------------------------------------------------
create or replace function public.priests_notify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.verification_status is distinct from old.verification_status
     and new.verification_status in ('APPROVED', 'REJECTED') then
    perform public.queue_notification('PRIEST_' || new.verification_status::text, new.id, new.id);
  end if;
  return null;
end $$;
create trigger priests_notify after update of verification_status on public.priests
  for each row execute function public.priests_notify();

create or replace function public.priest_payouts_notify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.direction = 'TO_PRIEST' then
    perform public.queue_notification('PAYOUT', new.id, new.priest_id, jsonb_build_object('amount', new.amount));
  end if;
  return null;
end $$;
create trigger priest_payouts_notify after insert on public.priest_payouts
  for each row execute function public.priest_payouts_notify();

-- ---------------------------------------------------------------------------------------------
-- Claiming (service role only). Events older than 6 hours are marked sent without going out:
-- "your Pandit is on the way" is no use the next day.
-- ---------------------------------------------------------------------------------------------
create or replace function public.claim_notification_events(p_limit integer default 300)
returns setof public.notification_events language sql security definer set search_path = public as $$
  update public.notification_events e
     set sent_at = now()
   where e.id in (
     select id from public.notification_events
     where sent_at is null
     order by id
     limit p_limit
     for update skip locked
   )
  returning e.*;
$$;
revoke execute on function public.claim_notification_events(integer) from public, anon, authenticated;
grant execute on function public.claim_notification_events(integer) to service_role;

select cron.schedule(
  'yagnika-notification-events', '*/5 * * * *',
  $$ select net.http_post(url := 'https://www.yagnika.co.in/api/notify/events', body := '{}'::jsonb, timeout_milliseconds := 30000) $$
);
