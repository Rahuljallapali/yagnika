-- =====================================================================================
-- 1. Devotee ↔ Pandit chat only while the booking is live
--    Open once a Pandit has accepted; closed when the pooja is completed or cancelled, or 12 hours
--    after the scheduled end (if nobody marked it complete). Old messages stay readable.
-- 2. Help & support chat: any user (devotee or Pandit) ↔ the Yagnika team (admins), optionally about
--    a booking or Samagri order. Admins have an inbox with unread counts and can close threads.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- 1. Booking chat window
-- -------------------------------------------------------------------------------------
create or replace function public.booking_chat_open(p_booking_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.bookings b
    where b.id = p_booking_id and b.priest_id is not null
      and b.status in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS')
      and now() < b.scheduled_end + interval '12 hours'
  );
$$;

drop policy messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.booking_chat_open(booking_id)
    and exists (select 1 from public.bookings b where b.id = booking_id and (b.user_id = auth.uid() or b.priest_id = auth.uid()))
  );

-- -------------------------------------------------------------------------------------
-- 2. Support chat
-- -------------------------------------------------------------------------------------
create type public.support_status as enum ('OPEN', 'CLOSED');

create table public.support_threads (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles (id) on delete cascade,
  subject             text not null check (char_length(subject) between 3 and 120),
  booking_id          uuid references public.bookings (id) on delete set null,
  samagri_order_id    uuid references public.samagri_orders (id) on delete set null,
  status              public.support_status not null default 'OPEN',
  last_message_at     timestamptz not null default now(),
  last_message_by     text not null default 'USER' check (last_message_by in ('USER', 'ADMIN')),
  user_last_read_at   timestamptz not null default now(),
  admin_last_read_at  timestamptz,
  closed_at           timestamptz,
  closed_by           uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now()
);
create index support_threads_user_idx on public.support_threads (user_id, last_message_at desc);
create index support_threads_inbox_idx on public.support_threads (status, last_message_at desc);

create table public.support_messages (
  id          bigint generated always as identity primary key,
  thread_id   uuid not null references public.support_threads (id) on delete cascade,
  sender_id   uuid references public.profiles (id) on delete set null,
  from_admin  boolean not null,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now()
);
create index support_messages_thread_idx on public.support_messages (thread_id, created_at);

-- Start a conversation (blocked accounts may still contact support, e.g. to appeal).
create or replace function public.start_support_thread(
  p_subject text, p_body text, p_booking_id uuid default null, p_order_id uuid default null
) returns public.support_threads language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_t public.support_threads; v_subject text := trim(coalesce(p_subject, '')); v_body text := trim(coalesce(p_body, ''));
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if char_length(v_subject) < 3 or char_length(v_body) < 1 then raise exception 'INVALID_REQUEST'; end if;
  if p_booking_id is not null and not exists (select 1 from public.bookings where id = p_booking_id and (user_id = v_uid or priest_id = v_uid)) then
    raise exception 'BOOKING_NOT_FOUND';
  end if;
  if p_order_id is not null and not exists (select 1 from public.samagri_orders where id = p_order_id and user_id = v_uid) then
    raise exception 'ORDER_NOT_FOUND';
  end if;
  if (select count(*) from public.support_threads where user_id = v_uid and status = 'OPEN') >= 5 then raise exception 'SUPPORT_LIMIT'; end if;

  insert into public.support_threads (user_id, subject, booking_id, samagri_order_id, last_message_at, user_last_read_at)
  values (v_uid, left(v_subject, 120), p_booking_id, p_order_id, clock_timestamp(), clock_timestamp()) returning * into v_t;
  insert into public.support_messages (thread_id, sender_id, from_admin, body) values (v_t.id, v_uid, false, left(v_body, 2000));
  return v_t;
end $$;

-- Send a message (the user on their own thread, or any admin). A user replying reopens a closed thread.
create or replace function public.send_support_message(p_thread_id uuid, p_body text)
returns public.support_messages language plpgsql security definer set search_path = public as $$
declare v_t public.support_threads; v_admin boolean := public.is_admin(); v_m public.support_messages; v_body text := trim(coalesce(p_body, ''));
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if char_length(v_body) < 1 then raise exception 'INVALID_REQUEST'; end if;
  select * into v_t from public.support_threads where id = p_thread_id for update;
  if v_t.id is null or (v_t.user_id <> auth.uid() and not v_admin) then raise exception 'FORBIDDEN'; end if;

  insert into public.support_messages (thread_id, sender_id, from_admin, body)
  values (p_thread_id, auth.uid(), v_admin and v_t.user_id <> auth.uid(), left(v_body, 2000))
  returning * into v_m;

  update public.support_threads
     set last_message_at = clock_timestamp(),
         last_message_by = case when v_m.from_admin then 'ADMIN' else 'USER' end,
         user_last_read_at = case when v_m.from_admin then user_last_read_at else clock_timestamp() end,
         admin_last_read_at = case when v_m.from_admin then clock_timestamp() else admin_last_read_at end,
         status = case when not v_m.from_admin then 'OPEN'::public.support_status else status end,
         closed_at = case when not v_m.from_admin then null else closed_at end
   where id = p_thread_id;
  return v_m;
end $$;

create or replace function public.mark_support_read(p_thread_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_t public.support_threads;
begin
  select * into v_t from public.support_threads where id = p_thread_id;
  if v_t.id is null then raise exception 'FORBIDDEN'; end if;
  if v_t.user_id = auth.uid() then
    update public.support_threads set user_last_read_at = clock_timestamp() where id = p_thread_id;
  elsif public.is_admin() then
    update public.support_threads set admin_last_read_at = clock_timestamp() where id = p_thread_id;
  else
    raise exception 'FORBIDDEN';
  end if;
end $$;

create or replace function public.admin_set_support_status(p_thread_id uuid, p_status public.support_status)
returns public.support_threads language plpgsql security definer set search_path = public as $$
declare v_t public.support_threads;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  update public.support_threads
     set status = p_status,
         closed_at = case when p_status = 'CLOSED' then now() end,
         closed_by = case when p_status = 'CLOSED' then auth.uid() end
   where id = p_thread_id returning * into v_t;
  if v_t.id is null then raise exception 'FORBIDDEN'; end if;
  perform public.log_admin_action(case when p_status = 'CLOSED' then 'support.close' else 'support.reopen' end, 'support', p_thread_id::text, '{}'::jsonb);
  return v_t;
end $$;

-- Unread counts: for the signed-in user (their threads) or, for admins, the support inbox.
create or replace function public.support_unread_count()
returns integer language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then
    (select count(*)::integer from public.support_threads
      where status = 'OPEN' and last_message_by = 'USER' and (admin_last_read_at is null or admin_last_read_at < last_message_at))
  else
    (select count(*)::integer from public.support_threads
      where user_id = auth.uid() and last_message_by = 'ADMIN' and user_last_read_at < last_message_at)
  end;
$$;

alter table public.support_threads enable row level security;
alter table public.support_messages enable row level security;
create policy support_threads_select on public.support_threads for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy support_messages_select on public.support_messages for select to authenticated
  using (exists (select 1 from public.support_threads t where t.id = thread_id and (t.user_id = auth.uid() or public.is_admin())));

grant select on public.support_threads, public.support_messages to authenticated;
grant all on public.support_threads, public.support_messages to service_role;
revoke execute on function public.start_support_thread(text, text, uuid, uuid) from anon;
revoke execute on function public.send_support_message(uuid, text) from anon;
revoke execute on function public.mark_support_read(uuid) from anon;
revoke execute on function public.admin_set_support_status(uuid, public.support_status) from anon;
revoke execute on function public.support_unread_count() from anon;
revoke execute on function public.booking_chat_open(uuid) from anon;

alter publication supabase_realtime add table public.support_threads, public.support_messages;

-- Account deletion also removes the user's support conversations
create or replace function public.anonymize_account(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_blockers text[];
begin
  if not exists (select 1 from public.profiles where id = p_user and deleted_at is null) then raise exception 'USER_NOT_FOUND'; end if;
  v_blockers := public.account_deletion_blockers(p_user);
  if cardinality(v_blockers) > 0 then raise exception 'ACCOUNT_DELETE_BLOCKED:%', array_to_string(v_blockers, ','); end if;

  -- personal details
  update public.profiles
     set full_name = 'Deleted user', email = null, phone = null, avatar_url = null,
         is_blocked = true, blocked_reason = 'Account deleted by the user', blocked_at = now(), deleted_at = now()
   where id = p_user;
  delete from public.addresses where user_id = p_user;

  -- exact addresses / contacts on their bookings and orders (amounts and dates stay for accounting)
  update public.booking_private bp
     set contact_name = 'Deleted user', contact_phone = '', address_line = 'Removed (account deleted)', lat = 0, lng = 0
    from public.bookings b
   where b.id = bp.booking_id and b.user_id = p_user;
  update public.bookings set notes = null where user_id = p_user;
  update public.samagri_orders
     set contact_name = 'Deleted user', contact_phone = case when fulfilment = 'DELIVERY' then '' end,
         address_line = case when fulfilment = 'DELIVERY' then 'Removed (account deleted)' end,
         lat = null, lng = null, notes = null
   where user_id = p_user;

  -- chats and reviews they wrote
  update public.messages set body = '[message removed — account deleted]' where sender_id = p_user;
  update public.reviews set reviewer_name = 'Devotee', comment = null where user_id = p_user;

  -- Pandit profile: hidden from devotees, personal fields cleared
  update public.priests
     set full_name = 'Deleted Pandit', phone = '6000000000', gotra = null, vedic_school = null, vedic_qualification = null,
         bio = null, id_proof_path = null, is_available = false,
         verification_status = case when verification_status = 'APPROVED' then 'SUSPENDED'::public.verification_status else verification_status end,
         verification_notes = 'Account deleted by the Pandit'
   where id = p_user;

  delete from public.offer_redemptions where user_id = p_user and released_at is not null;
  delete from public.priest_kyc where priest_id = p_user;
  delete from public.support_threads where user_id = p_user;
  delete from public.booking_live_locations where priest_id = p_user;

  insert into public.admin_audit_log (admin_id, action, entity, entity_id, details)
  values (null, 'user.self_delete', 'user', p_user::text, '{}'::jsonb);
end $$;
