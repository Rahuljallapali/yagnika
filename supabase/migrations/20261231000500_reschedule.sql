-- =====================================================================================
-- Rescheduling
--
-- The devotee can change the date and time once, while the pooja is more than 24 hours away.
-- The new time follows the booking rules (at least 2 hours ahead, within 365 days) and keeps
-- the booking's length. The assigned Pandit keeps the job when he is free at the new time;
-- otherwise the booking goes back to finding a Pandit (not counted against him). The admin can
-- move a booking at any time without the once-only limit (e.g. when the devotee calls).
-- =====================================================================================

alter table public.bookings
  add column reschedule_count integer not null default 0,
  add column rescheduled_from timestamptz;

-- Whether a Pandit has no other active job overlapping [p_start, p_end).
create or replace function public.priest_is_free(p_priest uuid, p_start timestamptz, p_end timestamptz, p_exclude uuid default null)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (
    select 1 from public.bookings o
    where o.priest_id = p_priest and o.id is distinct from p_exclude
      and o.status in ('ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS')
      and o.scheduled_start < p_end and o.scheduled_end > p_start
  );
$$;
revoke execute on function public.priest_is_free(uuid, timestamptz, timestamptz, uuid) from public, anon, authenticated;

-- Moves a booking (internal). Returns true when the assigned Pandit kept it.
create or replace function public.move_booking(p_booking_id uuid, p_new_start timestamptz, p_label text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_end timestamptz; v_keep boolean := true; v_label text;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  v_end := p_new_start + (v_b.scheduled_end - v_b.scheduled_start);
  v_label := coalesce(nullif(left(trim(coalesce(p_label, '')), 120), ''), v_b.muhurat_label);
  -- bookings_notify: this is a reschedule, not a Pandit dropping out or the team removing him
  perform set_config('yagnika.rescheduling', '1', true);

  if v_b.priest_id is not null then
    v_keep := public.priest_is_free(v_b.priest_id, p_new_start, v_end, v_b.id);
    if v_keep then
      update public.bookings
         set scheduled_start = p_new_start, scheduled_end = v_end, muhurat_label = v_label, rescheduled_from = v_b.scheduled_start
       where id = p_booking_id;
    else
      update public.bookings
         set scheduled_start = p_new_start, scheduled_end = v_end, muhurat_label = v_label, rescheduled_from = v_b.scheduled_start,
             priest_id = null, requested_priest_id = null, requested_at = null, status = 'PENDING',
             accepted_at = null, en_route_at = null
       where id = p_booking_id;
      perform public.assign_best_priest(p_booking_id);
    end if;
    perform public.queue_notification('JOB_RESCHEDULED', p_booking_id, v_b.priest_id,
      jsonb_build_object('from', v_b.scheduled_start, 'kept', v_keep));
  else
    update public.bookings
       set scheduled_start = p_new_start, scheduled_end = v_end, muhurat_label = v_label, rescheduled_from = v_b.scheduled_start
     where id = p_booking_id;
    if v_b.requested_priest_id is not null and not public.priest_is_free(v_b.requested_priest_id, p_new_start, v_end, v_b.id) then
      perform public.assign_best_priest(p_booking_id);
    end if;
  end if;

  perform set_config('yagnika.rescheduling', '', true);
  return v_keep;
end $$;
revoke execute on function public.move_booking(uuid, timestamptz, text) from public, anon, authenticated;

create or replace function public.reschedule_booking(p_booking_id uuid, p_new_start timestamptz, p_muhurat_label text default null)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings;
begin
  select * into v_b from public.bookings where id = p_booking_id and user_id = auth.uid() for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.status not in ('PENDING', 'ACCEPTED') then raise exception 'INVALID_STATUS'; end if;
  if v_b.reschedule_count >= 1 then raise exception 'RESCHEDULE_LIMIT'; end if;
  if v_b.scheduled_start < now() + interval '24 hours' then raise exception 'RESCHEDULE_TOO_LATE'; end if;
  if p_new_start is null or p_new_start < now() + interval '2 hours' or p_new_start > now() + interval '365 days'
     or p_new_start = v_b.scheduled_start then
    raise exception 'INVALID_SCHEDULE';
  end if;
  perform public.move_booking(p_booking_id, p_new_start, p_muhurat_label);
  update public.bookings set reschedule_count = reschedule_count + 1 where id = p_booking_id returning * into v_b;
  return v_b;
end $$;
revoke execute on function public.reschedule_booking(uuid, timestamptz, text) from anon;
grant execute on function public.reschedule_booking(uuid, timestamptz, text) to authenticated;

create or replace function public.admin_reschedule_booking(p_booking_id uuid, p_new_start timestamptz, p_note text default null)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_keep boolean;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.status not in ('PENDING', 'ACCEPTED') then raise exception 'INVALID_STATUS'; end if;
  if p_new_start is null or p_new_start < now() + interval '1 hour' or p_new_start > now() + interval '365 days'
     or p_new_start = v_b.scheduled_start then
    raise exception 'INVALID_SCHEDULE';
  end if;
  v_keep := public.move_booking(p_booking_id, p_new_start, 'Time changed by Yagnika');
  perform public.queue_notification('BOOKING_RESCHEDULED', p_booking_id, v_b.user_id, jsonb_build_object('from', v_b.scheduled_start));
  perform public.log_admin_action('booking.reschedule', 'booking', p_booking_id::text,
    jsonb_build_object('from', v_b.scheduled_start, 'to', p_new_start, 'previous_priest_id', v_b.priest_id,
                       'kept', v_keep, 'note', nullif(left(trim(coalesce(p_note, '')), 500), '')));
  select * into v_b from public.bookings where id = p_booking_id;
  return v_b;
end $$;
revoke execute on function public.admin_reschedule_booking(uuid, timestamptz, text) from anon;
grant execute on function public.admin_reschedule_booking(uuid, timestamptz, text) to authenticated;

-- Same as before, except a reschedule sends its own messages (JOB_RESCHEDULED / BOOKING_RESCHEDULED).
create or replace function public.bookings_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_actor uuid := auth.uid();
  v_moving boolean := coalesce(current_setting('yagnika.rescheduling', true), '') = '1';   -- move_booking sends its own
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
     and v_actor is distinct from old.priest_id and new.status is distinct from 'CANCELLED' and not v_moving then
    perform public.queue_notification('JOB_REMOVED', new.id, old.priest_id);
  end if;

  -- The Pandit dropped out: back to finding one.
  if old.status in ('ACCEPTED', 'PRIEST_EN_ROUTE') and new.status = 'PENDING' and not v_moving then
    perform public.queue_notification('BOOKING_RELEASED', new.id, new.user_id);
  end if;

  if new.status = 'PRIEST_EN_ROUTE' and old.status is distinct from 'PRIEST_EN_ROUTE' then
    perform public.queue_notification('BOOKING_EN_ROUTE', new.id, new.user_id);
  end if;

  if new.status = 'COMPLETED' and old.status is distinct from 'COMPLETED' then
    perform public.queue_notification('BOOKING_COMPLETED', new.id, new.user_id);
  end if;

  if new.status = 'CANCELLED' and old.status is distinct from 'CANCELLED' then
    if new.auto_cancelled then
      perform public.queue_notification('BOOKING_NO_PANDIT', new.id, new.user_id);
    elsif new.cancelled_by is distinct from new.user_id then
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
