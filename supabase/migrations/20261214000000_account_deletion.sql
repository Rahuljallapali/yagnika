-- =====================================================================================
-- Account deletion (required by Google Play and the App Store)
--
-- The delete-account Edge Function (service role) calls anonymize_account(), removes the user's
-- Storage files, then soft-deletes the auth user (auth.admin.deleteUser(id, true)) so the sign-in
-- itself is gone while booking / payment rows — which reference profiles and must be kept for
-- accounting — stay intact with no personal details.
--
-- Blocked while something is still open: active bookings (as devotee or Pandit), delivery orders on
-- the way, a refund still due to them, or (Pandits) a payout balance Yagnika still owes them.
-- Admin accounts can't be deleted this way (demote first).
-- =====================================================================================

alter table public.profiles add column deleted_at timestamptz;

-- What still blocks deletion (shown to the user before they confirm). Empty array = can delete.
create or replace function public.account_deletion_blockers(p_user uuid)
returns text[] language plpgsql stable security definer set search_path = public as $$
declare v text[] := '{}';
begin
  if exists (select 1 from public.profiles where id = p_user and role = 'ADMIN') then
    v := array_append(v, 'ADMIN_ACCOUNT');
  end if;
  if exists (select 1 from public.bookings where (user_id = p_user or priest_id = p_user)
             and status in ('PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS')) then
    v := array_append(v, 'ACTIVE_BOOKINGS');
  end if;
  if exists (select 1 from public.samagri_orders where user_id = p_user and fulfilment = 'DELIVERY'
             and status in ('PLACED', 'PACKED', 'OUT_FOR_DELIVERY')) then
    v := array_append(v, 'ACTIVE_ORDERS');
  end if;
  if exists (select 1 from public.bookings b where b.user_id = p_user and b.status = 'CANCELLED' and public.booking_refund_due(b.id) > 0)
     or exists (select 1 from public.samagri_orders o where o.user_id = p_user and public.order_refund_due(o.id) > 0)
     or exists (select 1 from public.refunds r where r.user_id = p_user and r.status = 'PENDING') then
    v := array_append(v, 'REFUND_DUE');
  end if;
  if exists (select 1 from public.priest_balance_rows(p_user) x where x.balance > 0) then
    v := array_append(v, 'PAYOUT_DUE');
  end if;
  return v;
end $$;

-- For the signed-in user's "Delete my account" screen.
create or replace function public.my_account_deletion_blockers()
returns text[] language sql stable security definer set search_path = public as $$
  select public.account_deletion_blockers(auth.uid());
$$;

-- Service role only (called by the delete-account Edge Function after verifying the user).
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

  insert into public.admin_audit_log (admin_id, action, entity, entity_id, details)
  values (null, 'user.self_delete', 'user', p_user::text, '{}'::jsonb);
end $$;

revoke execute on function public.account_deletion_blockers(uuid) from public, anon, authenticated;
revoke execute on function public.anonymize_account(uuid) from public, anon, authenticated;
grant execute on function public.anonymize_account(uuid) to service_role;
grant execute on function public.account_deletion_blockers(uuid) to service_role;
revoke execute on function public.my_account_deletion_blockers() from anon;
