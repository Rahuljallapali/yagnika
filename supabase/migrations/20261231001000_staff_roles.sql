-- =====================================================================================
-- Staff roles
--
-- Admins are FULL (everything) or SUPPORT (day-to-day work: bookings, Pandit assignment,
-- no-shows, Pandit approval, support inbox, orders and stock, reviews, users). Only FULL
-- admins can: change platform settings, offers, pooja and samagri prices, delete poojas,
-- approve or mark refunds, record payouts, verify UPI payments, set a final Dakshina,
-- activate a Pandit without the fee, and change who is an admin. Existing admins are FULL;
-- someone made an admin later starts as SUPPORT. There is always at least one FULL admin.
-- =====================================================================================

alter table public.profiles
  add column admin_access text not null default 'SUPPORT' check (admin_access in ('FULL', 'SUPPORT'));
update public.profiles set admin_access = 'FULL' where role = 'ADMIN';

create or replace function public.is_full_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() and exists (select 1 from public.profiles where id = auth.uid() and admin_access = 'FULL');
$$;
grant execute on function public.is_full_admin() to authenticated;

create or replace function public.admin_set_admin_access(p_user_id uuid, p_access text)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare v_p public.profiles;
begin
  if not public.is_full_admin() then raise exception 'FULL_ADMIN_ONLY'; end if;
  if p_access not in ('FULL', 'SUPPORT') then raise exception 'INVALID_ROLE'; end if;
  select * into v_p from public.profiles where id = p_user_id for update;
  if v_p.id is null then raise exception 'USER_NOT_FOUND'; end if;
  if v_p.role <> 'ADMIN' then raise exception 'INVALID_ROLE'; end if;
  if p_access = 'SUPPORT' and v_p.admin_access = 'FULL' and not exists (
    select 1 from public.profiles where role = 'ADMIN' and admin_access = 'FULL' and id <> p_user_id and not is_blocked
  ) then
    raise exception 'LAST_FULL_ADMIN';
  end if;
  update public.profiles set admin_access = p_access where id = p_user_id returning * into v_p;
  perform public.log_admin_action('user.admin_access', 'user', p_user_id::text, jsonb_build_object('access', p_access));
  return v_p;
end $$;
revoke execute on function public.admin_set_admin_access(uuid, text) from anon;
grant execute on function public.admin_set_admin_access(uuid, text) to authenticated;

-- Table rules: settings, offers, poojas and samagri prices are FULL-admin only.
drop policy settings_admin on public.platform_settings;
create policy settings_admin on public.platform_settings for update to authenticated using (public.is_full_admin()) with check (public.is_full_admin());
drop policy offers_admin on public.offers;
create policy offers_admin on public.offers for all to authenticated using (public.is_full_admin()) with check (public.is_full_admin());
drop policy poojas_admin on public.poojas;
create policy poojas_admin on public.poojas for all to authenticated using (public.is_full_admin()) with check (public.is_full_admin());
drop policy samagri_admin on public.samagri_items;
create policy samagri_admin on public.samagri_items for all to authenticated using (public.is_full_admin()) with check (public.is_full_admin());

-- -------------------------------------------------------------------------------------
-- Latest versions of the FULL-only admin functions, with is_full_admin()
-- -------------------------------------------------------------------------------------

-- from 20261211000200_admin_delete_pooja.sql
create or replace function public.admin_delete_pooja(p_pooja_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_p public.poojas;
begin
  if not public.is_full_admin() then raise exception 'FULL_ADMIN_ONLY'; end if;
  select * into v_p from public.poojas where id = p_pooja_id for update;
  if v_p.id is null then raise exception 'POOJA_NOT_FOUND'; end if;
  if exists (select 1 from public.bookings where pooja_id = p_pooja_id) then raise exception 'POOJA_HAS_BOOKINGS'; end if;

  -- tidy references that have no foreign key
  update public.offers set pooja_ids = array_remove(pooja_ids, p_pooja_id) where p_pooja_id = any (pooja_ids);
  update public.priests set specializations = array_remove(specializations, v_p.slug) where v_p.slug = any (specializations);

  delete from public.poojas where id = p_pooja_id;   -- checklist rows cascade; delivery orders keep their items (pooja_id → null)

  perform public.log_admin_action('pooja.delete', 'pooja', p_pooja_id::text,
    jsonb_build_object('slug', v_p.slug, 'name', v_p.name));
end $$;


-- from 20261212000000_refunds.sql
create or replace function public.admin_mark_refunded(p_booking_id uuid)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_due integer;
begin
  if not public.is_full_admin() then raise exception 'FULL_ADMIN_ONLY'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  v_due := public.booking_refund_due(p_booking_id);
  if v_b.status <> 'CANCELLED' or v_due <= 0 then raise exception 'INVALID_STATUS'; end if;
  insert into public.refunds (kind, user_id, booking_id, amount, status, reason, created_by, processed_at)
  values ('BOOKING', v_b.user_id, v_b.id, v_due, 'MANUAL', 'Refunded outside Razorpay (cash / bank transfer)', auth.uid(), now());
  update public.bookings set refunded_at = now() where id = p_booking_id returning * into v_b;
  perform public.log_admin_action('refund.manual', 'booking', p_booking_id::text, jsonb_build_object('amount', v_due));
  return v_b;
end $$;


-- from 20261212000000_refunds.sql
create or replace function public.admin_mark_samagri_refunded(p_order_id uuid)
returns public.samagri_orders language plpgsql security definer set search_path = public as $$
declare v_o public.samagri_orders; v_due integer;
begin
  if not public.is_full_admin() then raise exception 'FULL_ADMIN_ONLY'; end if;
  select * into v_o from public.samagri_orders where id = p_order_id for update;
  if v_o.id is null then raise exception 'ORDER_NOT_FOUND'; end if;
  v_due := public.order_refund_due(p_order_id);
  if v_due <= 0 then raise exception 'INVALID_STATUS'; end if;
  insert into public.refunds (kind, user_id, samagri_order_id, amount, status, reason, created_by, processed_at)
  values ('ORDER', v_o.user_id, v_o.id, v_due, 'MANUAL', 'Refunded outside Razorpay (cash / bank transfer)', auth.uid(), now());
  update public.samagri_orders set refunded_at = now() where id = p_order_id returning * into v_o;
  perform public.log_admin_action('refund.manual', 'order', p_order_id::text, jsonb_build_object('amount', v_due));
  return v_o;
end $$;


-- from 20261210000100_admin_console.sql
create or replace function public.admin_record_payout(
  p_priest_id uuid, p_amount integer, p_method text, p_direction text default 'TO_PRIEST',
  p_reference text default null, p_note text default null
) returns public.priest_payouts language plpgsql security definer set search_path = public as $$
declare v_row public.priest_payouts;
begin
  if not public.is_full_admin() then raise exception 'FULL_ADMIN_ONLY'; end if;
  if not exists (select 1 from public.priests where id = p_priest_id) then raise exception 'PRIEST_PROFILE_MISSING'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000 then raise exception 'INVALID_PAYOUT'; end if;
  if coalesce(p_method, '') not in ('UPI', 'BANK', 'CASH', 'OTHER') or coalesce(p_direction, '') not in ('TO_PRIEST', 'FROM_PRIEST') then
    raise exception 'INVALID_REQUEST';
  end if;
  insert into public.priest_payouts (priest_id, direction, amount, method, reference, note, created_by)
  values (p_priest_id, p_direction, p_amount, p_method, nullif(left(trim(coalesce(p_reference, '')), 120), ''),
          nullif(left(trim(coalesce(p_note, '')), 500), ''), auth.uid())
  returning * into v_row;
  perform public.log_admin_action('payout.record', 'priest', p_priest_id::text,
    jsonb_build_object('payout_id', v_row.id, 'amount', p_amount, 'direction', p_direction, 'method', p_method));
  return v_row;
end $$;


-- from 20261210000100_admin_console.sql
create or replace function public.admin_set_user_role(p_user_id uuid, p_role public.user_role)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare v_p public.profiles;
begin
  if not public.is_full_admin() then raise exception 'FULL_ADMIN_ONLY'; end if;
  if p_user_id = auth.uid() then raise exception 'CANNOT_MODIFY_SELF'; end if;
  if p_role not in ('USER', 'ADMIN') then raise exception 'INVALID_ROLE'; end if;
  select * into v_p from public.profiles where id = p_user_id for update;
  if v_p.id is null then raise exception 'USER_NOT_FOUND'; end if;
  if v_p.role = 'PRIEST' or exists (select 1 from public.priests where id = p_user_id) then raise exception 'INVALID_ROLE'; end if;
  if p_role = 'ADMIN' and v_p.is_blocked then raise exception 'ACCOUNT_BLOCKED'; end if;
  if p_role <> 'ADMIN' and v_p.role = 'ADMIN' and v_p.admin_access = 'FULL' and not exists (
    select 1 from public.profiles where role = 'ADMIN' and admin_access = 'FULL' and id <> p_user_id and not is_blocked
  ) then
    raise exception 'LAST_FULL_ADMIN';
  end if;
  update public.profiles set role = p_role where id = p_user_id returning * into v_p;
  perform public.log_admin_action('user.role', 'user', p_user_id::text, jsonb_build_object('role', p_role));
  return v_p;
end $$;


-- from 20261228000000_payment_safety.sql
create or replace function public.admin_verify_upi_payment(p_payment_id uuid, p_approve boolean, p_note text default null)
returns public.payments language plpgsql security definer set search_path = public as $$
declare v_p public.payments; v_note text := nullif(left(trim(coalesce(p_note, '')), 300), '');
begin
  if not public.is_full_admin() then raise exception 'FULL_ADMIN_ONLY'; end if;
  select * into v_p from public.payments where id = p_payment_id for update;
  if v_p.id is null then raise exception 'PAYMENT_NOT_FOUND'; end if;
  if v_p.method <> 'UPI_MANUAL' or v_p.status <> 'CREATED' then raise exception 'INVALID_STATUS'; end if;
  if not p_approve and v_note is null then raise exception 'INVALID_REQUEST'; end if;   -- say why it was rejected

  update public.payments set verified_by = auth.uid(), verified_at = now(), review_note = v_note where id = p_payment_id;
  if p_approve then
    v_p := public.finalize_payment(p_payment_id, null, v_p.amount_paise,
      jsonb_build_object('source', 'upi_manual', 'utr', v_p.utr, 'verified_by', auth.uid(), 'note', v_note));
    if v_p.surplus then raise exception 'ALREADY_PAID'; end if;   -- rolls the confirmation back
  else
    perform public.fail_payment(p_payment_id, jsonb_build_object('source', 'upi_manual', 'utr', v_p.utr, 'rejected_by', auth.uid(), 'reason', v_note));
  end if;
  select * into v_p from public.payments where id = p_payment_id;

  perform public.log_admin_action(case when p_approve then 'payment.upi_confirm' else 'payment.upi_reject' end, 'payment', p_payment_id::text,
    jsonb_build_object('utr', v_p.utr, 'amount', v_p.amount_paise / 100, 'purpose', v_p.purpose, 'note', v_note));
  return v_p;
end $$;


-- from 20261211000100_pooja_ranges_helpline.sql
create or replace function public.admin_set_booking_dakshina(p_booking_id uuid, p_dakshina integer, p_note text default null)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_total integer; v_old integer;
begin
  if not public.is_full_admin() then raise exception 'FULL_ADMIN_ONLY'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_b.status in ('COMPLETED', 'CANCELLED') then raise exception 'INVALID_STATUS'; end if;
  if p_dakshina is null or p_dakshina < 1 or p_dakshina > 1000000 then raise exception 'INVALID_DAKSHINA'; end if;
  v_total := greatest(0, p_dakshina + v_b.samagri_amount + v_b.platform_fee - v_b.discount_amount);
  if v_total < v_b.amount_paid then raise exception 'INVALID_DAKSHINA'; end if;
  v_old := v_b.dakshina_amount;
  update public.bookings
     set dakshina_amount = p_dakshina,
         total_amount = v_total,
         advance_amount = least(advance_amount, v_total),
         payment_status = case when v_total = 0 or amount_paid >= v_total then 'PAID'::public.booking_payment_status
                               when amount_paid > 0 then 'ADVANCE_PAID'::public.booking_payment_status
                               else 'UNPAID'::public.booking_payment_status end
   where id = p_booking_id returning * into v_b;
  perform public.log_admin_action('booking.dakshina', 'booking', p_booking_id::text,
    jsonb_build_object('from', v_old, 'to', p_dakshina, 'total', v_total, 'note', nullif(left(trim(coalesce(p_note, '')), 500), '')));
  return v_b;
end $$;


-- from 20261215000000_commission_kyc_tracking.sql
create or replace function public.admin_activate_priest(p_priest_id uuid, p_note text default null)
returns public.priests language plpgsql security definer set search_path = public as $$
declare v_row public.priests; v_waived boolean;
begin
  if not public.is_full_admin() then raise exception 'FULL_ADMIN_ONLY'; end if;
  select * into v_row from public.priests where id = p_priest_id for update;
  if v_row.id is null then raise exception 'PRIEST_PROFILE_MISSING'; end if;
  if v_row.verification_status::text = 'SUSPENDED' then raise exception 'INVALID_STATUS'; end if;   -- use Reinstate
  if public.is_blocked(p_priest_id) then raise exception 'ACCOUNT_BLOCKED'; end if;
  if not public.priest_kyc_complete(p_priest_id) then raise exception 'KYC_REQUIRED'; end if;
  v_waived := not v_row.is_verified_paid;

  update public.priests
     set verification_status = 'APPROVED',
         verified_at = coalesce(verified_at, now()),
         verification_notes = nullif(trim(coalesce(p_note, '')), ''),
         is_verified_paid = true,
         paid_at = coalesce(paid_at, now()),
         fee_waived = fee_waived or v_waived,
         fee_waived_by = case when v_waived then auth.uid() else fee_waived_by end,
         fee_waived_at = case when v_waived then now() else fee_waived_at end
   where id = p_priest_id returning * into v_row;

  perform public.log_admin_action(case when v_waived then 'priest.activate_waived' else 'priest.activate' end,
    'priest', p_priest_id::text, jsonb_build_object('fee_waived', v_waived, 'note', nullif(trim(coalesce(p_note, '')), '')));
  return v_row;
end $$;

