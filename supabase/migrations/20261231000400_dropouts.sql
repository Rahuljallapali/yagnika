-- =====================================================================================
-- Pandit drop-outs
--
-- A Pandit can release an accepted job in the app only while the pooja is more than 24 hours
-- away (RELEASE_TOO_LATE otherwise: he must contact support, so a person finds a replacement).
-- Every release is recorded in priest_strikes as a DROP_OUT. When the admin takes a booking
-- off a Pandit because he asked to drop out, the admin can count it too: LATE_DROP_OUT inside
-- 24 hours, DROP_OUT before that.
-- =====================================================================================

create or replace function public.release_booking(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_b public.bookings;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.priest_id is distinct from auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_b.status not in ('ACCEPTED', 'PRIEST_EN_ROUTE') then raise exception 'INVALID_STATUS'; end if;
  if v_b.scheduled_start < now() + interval '24 hours' then raise exception 'RELEASE_TOO_LATE'; end if;

  insert into public.booking_declines (booking_id, priest_id) values (p_booking_id, auth.uid()) on conflict do nothing;
  insert into public.priest_strikes (priest_id, booking_id, kind, note)
  values (auth.uid(), p_booking_id, 'DROP_OUT', 'Released the booking in the app');
  update public.bookings
     set priest_id = null, requested_priest_id = null, status = 'PENDING', accepted_at = null, en_route_at = null
   where id = p_booking_id;
  perform public.assign_best_priest(p_booking_id);
end $$;
revoke execute on function public.release_booking(uuid) from anon;

drop function public.admin_unassign_booking(uuid, boolean, text);
create function public.admin_unassign_booking(
  p_booking_id   uuid,
  p_auto_match   boolean default true,
  p_note         text default null,
  p_count_strike boolean default false
) returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_prev uuid; v_kind text;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.status not in ('ACCEPTED', 'PRIEST_EN_ROUTE') or v_b.priest_id is null then raise exception 'INVALID_STATUS'; end if;
  v_prev := v_b.priest_id;
  insert into public.booking_declines (booking_id, priest_id) values (v_b.id, v_prev) on conflict do nothing;
  if coalesce(p_count_strike, false) then
    v_kind := case when v_b.scheduled_start < now() + interval '24 hours' then 'LATE_DROP_OUT' else 'DROP_OUT' end;
    insert into public.priest_strikes (priest_id, booking_id, kind, note, created_by)
    values (v_prev, v_b.id, v_kind, nullif(left(trim(coalesce(p_note, '')), 500), ''), auth.uid());
  end if;
  update public.bookings
     set priest_id = null, requested_priest_id = null, requested_at = null, status = 'PENDING',
         accepted_at = null, en_route_at = null
   where id = p_booking_id;
  if coalesce(p_auto_match, true) then perform public.assign_best_priest(p_booking_id); end if;
  select * into v_b from public.bookings where id = p_booking_id;
  perform public.log_admin_action('booking.unassign', 'booking', p_booking_id::text,
    jsonb_build_object('previous_priest_id', v_prev, 'auto_match', coalesce(p_auto_match, true),
                       'strike', v_kind,
                       'note', nullif(left(trim(coalesce(p_note, '')), 500), '')));
  return v_b;
end $$;
revoke execute on function public.admin_unassign_booking(uuid, boolean, text, boolean) from anon;
grant execute on function public.admin_unassign_booking(uuid, boolean, text, boolean) to authenticated;

-- An admin can remove a strike that was recorded by mistake.
create or replace function public.admin_remove_strike(p_strike_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_s public.priest_strikes;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  delete from public.priest_strikes where id = p_strike_id returning * into v_s;
  if v_s.id is null then raise exception 'NOT_FOUND'; end if;
  perform public.log_admin_action('priest.strike_removed', 'priest', v_s.priest_id::text,
    jsonb_build_object('kind', v_s.kind, 'booking_id', v_s.booking_id));
end $$;
revoke execute on function public.admin_remove_strike(uuid) from anon;
grant execute on function public.admin_remove_strike(uuid) to authenticated;
