-- =====================================================================================
-- Pandit no-shows and bookings left open after the pooja time.
--
-- * From 30 minutes after the start, the devotee can say "Yes, the pooja is done" (the booking is
--   completed) or "Pandit didn't come" (a report the admins review). A report notes whether the
--   Pandit had entered the devotee's arrival code.
-- * An admin confirms the no-show (the booking is cancelled with no fee and the no-show is
--   recorded against the Pandit; the refund then waits for the admin's approval like every
--   refund) or dismisses it (the devotee is told).
-- * Three hours after the pooja's end, a booking still not completed is flagged once: the devotee
--   is asked whether it happened, the Pandit is asked to mark it complete, the admins are alerted.
--
-- priest_strikes records no-shows and drop-outs (drop-outs are added in the next migration).
-- =====================================================================================

create table public.priest_strikes (
  id          uuid primary key default gen_random_uuid(),
  priest_id   uuid not null references public.priests (id) on delete cascade,
  booking_id  uuid references public.bookings (id) on delete set null,
  kind        text not null check (kind in ('NO_SHOW', 'DROP_OUT', 'LATE_DROP_OUT')),
  note        text,
  created_by  uuid references public.profiles (id) on delete set null,   -- null = the Pandit himself / the system
  created_at  timestamptz not null default now()
);
create index priest_strikes_priest_idx on public.priest_strikes (priest_id, created_at desc);
alter table public.priest_strikes enable row level security;
create policy priest_strikes_read on public.priest_strikes for select to authenticated
  using (priest_id = auth.uid() or public.is_admin());
grant select on public.priest_strikes to authenticated;

create table public.booking_issues (
  id           uuid primary key default gen_random_uuid(),
  booking_id   uuid not null references public.bookings (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  kind         text not null default 'NO_SHOW' check (kind in ('NO_SHOW')),
  note         text,
  arrived      boolean not null default false,   -- the Pandit had entered the arrival code
  status       text not null default 'OPEN' check (status in ('OPEN', 'CONFIRMED', 'DISMISSED')),
  resolution   text,
  resolved_by  uuid references public.profiles (id) on delete set null,
  resolved_at  timestamptz,
  created_at   timestamptz not null default now(),
  unique (booking_id, kind)
);
create index booking_issues_open_idx on public.booking_issues (created_at) where status = 'OPEN';
alter table public.booking_issues enable row level security;
create policy booking_issues_read on public.booking_issues for select to authenticated
  using (user_id = auth.uid() or public.is_admin()
         or exists (select 1 from public.bookings b where b.id = booking_id and b.priest_id = auth.uid()));
grant select on public.booking_issues to authenticated;

-- -------------------------------------------------------------------------------------
-- Devotee: "Pandit didn't come"
-- -------------------------------------------------------------------------------------
create or replace function public.report_no_show(p_booking_id uuid, p_note text default null)
returns public.booking_issues language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_i public.booking_issues;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null or v_b.user_id is distinct from auth.uid() then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.status not in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS') or v_b.priest_id is null then raise exception 'INVALID_STATUS'; end if;
  if now() < v_b.scheduled_start + interval '30 minutes' then raise exception 'TOO_EARLY'; end if;
  if now() > v_b.scheduled_end + interval '7 days' then raise exception 'TOO_LATE'; end if;

  insert into public.booking_issues (booking_id, user_id, kind, note, arrived)
  values (p_booking_id, v_b.user_id, 'NO_SHOW', nullif(left(trim(coalesce(p_note, '')), 500), ''), v_b.started_at is not null)
  on conflict (booking_id, kind) do nothing
  returning * into v_i;
  if v_i.id is null then raise exception 'ALREADY_REPORTED'; end if;

  perform public.queue_notification('ADMIN_NO_SHOW', p_booking_id, a.id, jsonb_build_object('arrived', v_i.arrived))
    from public.profiles a where a.role = 'ADMIN' and not a.is_blocked;
  perform public.queue_notification('JOB_NO_SHOW_REPORTED', p_booking_id, v_b.priest_id);
  return v_i;
end $$;

-- -------------------------------------------------------------------------------------
-- Devotee: "Yes, the pooja is done" (when the Pandit has not marked it complete)
-- -------------------------------------------------------------------------------------
create or replace function public.confirm_pooja_done(p_booking_id uuid)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null or v_b.user_id is distinct from auth.uid() then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.status not in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS') or v_b.priest_id is null then raise exception 'INVALID_STATUS'; end if;
  if now() < v_b.scheduled_start + interval '30 minutes' then raise exception 'TOO_EARLY'; end if;
  if exists (select 1 from public.booking_issues i where i.booking_id = p_booking_id and i.status = 'OPEN') then raise exception 'ALREADY_REPORTED'; end if;
  update public.bookings
     set status = 'COMPLETED', completed_at = now(),
         en_route_at = coalesce(en_route_at, now()), started_at = coalesce(started_at, scheduled_start)
   where id = p_booking_id returning * into v_b;
  update public.priests set completed_count = completed_count + 1 where id = v_b.priest_id;
  return v_b;
end $$;

-- -------------------------------------------------------------------------------------
-- Admin: confirm or dismiss a report
-- -------------------------------------------------------------------------------------
create or replace function public.admin_resolve_no_show(p_issue_id uuid, p_confirm boolean, p_note text default null)
returns public.booking_issues language plpgsql security definer set search_path = public as $$
declare v_i public.booking_issues; v_b public.bookings; v_note text := nullif(left(trim(coalesce(p_note, '')), 500), '');
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_i from public.booking_issues where id = p_issue_id for update;
  if v_i.id is null then raise exception 'NOT_FOUND'; end if;
  if v_i.status <> 'OPEN' then raise exception 'INVALID_STATUS'; end if;
  select * into v_b from public.bookings where id = v_i.booking_id for update;

  if p_confirm then
    if v_b.status not in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS', 'COMPLETED') then raise exception 'INVALID_STATUS'; end if;
    if v_b.status = 'COMPLETED' then
      update public.priests set completed_count = greatest(0, completed_count - 1) where id = v_b.priest_id;
    end if;
    update public.bookings
       set status = 'CANCELLED', cancelled_at = now(), cancelled_by = auth.uid(), cancellation_fee = 0,
           cancel_reason = coalesce(v_note, 'The Pandit did not come.')
     where id = v_b.id;
    insert into public.priest_strikes (priest_id, booking_id, kind, note, created_by)
    values (v_b.priest_id, v_b.id, 'NO_SHOW', v_note, auth.uid());
  else
    perform public.queue_notification('NO_SHOW_DISMISSED', v_b.id, v_b.user_id);
  end if;

  update public.booking_issues
     set status = case when p_confirm then 'CONFIRMED' else 'DISMISSED' end,
         resolution = v_note, resolved_by = auth.uid(), resolved_at = now()
   where id = p_issue_id returning * into v_i;
  perform public.log_admin_action(case when p_confirm then 'booking.no_show_confirmed' else 'booking.no_show_dismissed' end,
    'booking', v_b.id::text, jsonb_build_object('note', v_note, 'arrived', v_i.arrived));
  return v_i;
end $$;

-- -------------------------------------------------------------------------------------
-- Bookings not completed 3 hours after their end (service role, from booking-sweeper)
-- -------------------------------------------------------------------------------------
create or replace function public.sweep_overdue_bookings()
returns integer language plpgsql security definer set search_path = public as $$
declare v_b record; v_n integer := 0;
begin
  for v_b in
    select b.id, b.user_id, b.priest_id from public.bookings b
    where b.status in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS')
      and b.scheduled_end < now() - interval '3 hours'
      and b.scheduled_end > now() - interval '30 days'
      and not exists (select 1 from public.notification_log l where l.key = 'OVERDUE:' || b.id)
  loop
    insert into public.notification_log (key) values ('OVERDUE:' || v_b.id) on conflict do nothing;
    if found then
      perform public.queue_notification('BOOKING_CHECK', v_b.id, v_b.user_id);
      perform public.queue_notification('JOB_CHECK', v_b.id, v_b.priest_id);
      perform public.queue_notification('ADMIN_OVERDUE', v_b.id, a.id)
        from public.profiles a where a.role = 'ADMIN' and not a.is_blocked;
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;

revoke execute on function public.report_no_show(uuid, text) from public, anon;
revoke execute on function public.confirm_pooja_done(uuid) from public, anon;
revoke execute on function public.admin_resolve_no_show(uuid, boolean, text) from public, anon;
revoke execute on function public.sweep_overdue_bookings() from public, anon, authenticated;
grant execute on function public.report_no_show(uuid, text) to authenticated;
grant execute on function public.confirm_pooja_done(uuid) to authenticated;
grant execute on function public.admin_resolve_no_show(uuid, boolean, text) to authenticated;
grant execute on function public.sweep_overdue_bookings() to service_role;
