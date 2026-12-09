-- =====================================================================================
-- Pay by UPI (manual verification) — an alternative to Razorpay
--
-- The customer pays Yagnika's UPI ID (QR / UPI app link with the exact amount), then submits the
-- UPI transaction reference (UTR). The payment stays CREATED ("being verified") until an admin
-- checks the UPI app and confirms it, which runs the same finalize_payment() as the Razorpay
-- webhook (booking becomes paid, order placed, Pandit fee marked paid…). Rejecting marks it FAILED.
-- Refunds for these payments are manual (bank / UPI) — "Mark refunded manually" in Admin.
-- =====================================================================================

alter table public.platform_settings
  add column upi_enabled    boolean not null default false,
  add column upi_id         text check (upi_id is null or upi_id ~ '^[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9.-]{1,64}$'),
  add column upi_payee_name text check (upi_payee_name is null or char_length(upi_payee_name) between 2 and 80),
  add constraint platform_settings_upi_ready check (not upi_enabled or (upi_id is not null and upi_payee_name is not null));

alter table public.payments
  add column utr           text unique check (utr is null or utr ~ '^[A-Za-z0-9]{8,35}$'),
  add column submitted_at  timestamptz,
  add column verified_by   uuid references public.profiles (id) on delete set null,
  add column verified_at   timestamptz,
  add column review_note   text;
create index payments_upi_pending_idx on public.payments (submitted_at) where method = 'UPI_MANUAL' and status = 'CREATED';

-- Customer submits a UPI payment for verification. Amounts are computed here, never trusted from the client.
create or replace function public.submit_upi_payment(
  p_purpose public.payment_purpose, p_utr text,
  p_booking_id uuid default null, p_order_id uuid default null, p_amount integer default null
) returns public.payments language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_settings public.platform_settings;
  v_utr text := upper(regexp_replace(coalesce(p_utr, ''), '\s', '', 'g'));
  v_amount integer;
  v_b public.bookings;
  v_o public.samagri_orders;
  v_p public.payments;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_settings from public.platform_settings where id = 1;
  if not v_settings.upi_enabled then raise exception 'UPI_DISABLED'; end if;
  if v_utr !~ '^[A-Z0-9]{8,35}$' then raise exception 'INVALID_UTR'; end if;
  if exists (select 1 from public.payments where utr = v_utr) then raise exception 'UTR_ALREADY_USED'; end if;

  if p_purpose = 'BOOKING_ADVANCE' then
    select * into v_b from public.bookings where id = p_booking_id and user_id = v_uid for update;
    if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
    if v_b.status = 'CANCELLED' or v_b.payment_status <> 'UNPAID' or v_b.advance_amount <= 0 then raise exception 'INVALID_STATUS'; end if;
    v_amount := v_b.advance_amount;
  elsif p_purpose = 'SAMAGRI_ORDER' then
    select * into v_o from public.samagri_orders where id = p_order_id and user_id = v_uid for update;
    if v_o.id is null then raise exception 'ORDER_NOT_FOUND'; end if;
    if v_o.fulfilment <> 'DELIVERY' or v_o.status <> 'PENDING_PAYMENT' or v_o.total_amount <= 0 then raise exception 'INVALID_STATUS'; end if;
    v_amount := v_o.total_amount;
  elsif p_purpose = 'PRIEST_ONBOARDING' then
    if not exists (select 1 from public.priests where id = v_uid and not is_verified_paid) then raise exception 'INVALID_STATUS'; end if;
    v_amount := v_settings.priest_onboarding_fee;
  elsif p_purpose = 'DAKSHINA_TIP' then
    select * into v_b from public.bookings where id = p_booking_id and user_id = v_uid;
    if v_b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
    if v_b.status <> 'COMPLETED' then raise exception 'INVALID_STATUS'; end if;
    if p_amount is null or p_amount < 11 or p_amount > 50000 then raise exception 'INVALID_AMOUNT'; end if;
    v_amount := p_amount;
  else
    raise exception 'INVALID_REQUEST';   -- balances are paid to the Pandit directly
  end if;

  -- one pending UPI submission per booking / order / fee at a time
  if exists (
    select 1 from public.payments
    where method = 'UPI_MANUAL' and status = 'CREATED' and purpose = p_purpose and user_id = v_uid
      and booking_id is not distinct from (case when p_purpose in ('BOOKING_ADVANCE', 'DAKSHINA_TIP') then p_booking_id end)
      and samagri_order_id is not distinct from (case when p_purpose = 'SAMAGRI_ORDER' then p_order_id end)
  ) then
    raise exception 'UPI_ALREADY_SUBMITTED';
  end if;

  insert into public.payments (user_id, booking_id, samagri_order_id, purpose, method, amount_paise, status, utr, submitted_at)
  values (v_uid,
          case when p_purpose in ('BOOKING_ADVANCE', 'DAKSHINA_TIP') then p_booking_id end,
          case when p_purpose = 'SAMAGRI_ORDER' then p_order_id end,
          p_purpose, 'UPI_MANUAL', v_amount * 100, 'CREATED', v_utr, now())
  returning * into v_p;
  return v_p;
end $$;

-- Admin confirms (runs the normal payment finalisation) or rejects a UPI submission.
create or replace function public.admin_verify_upi_payment(p_payment_id uuid, p_approve boolean, p_note text default null)
returns public.payments language plpgsql security definer set search_path = public as $$
declare v_p public.payments; v_note text := nullif(left(trim(coalesce(p_note, '')), 300), '');
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_p from public.payments where id = p_payment_id for update;
  if v_p.id is null then raise exception 'PAYMENT_NOT_FOUND'; end if;
  if v_p.method <> 'UPI_MANUAL' or v_p.status <> 'CREATED' then raise exception 'INVALID_STATUS'; end if;
  if not p_approve and v_note is null then raise exception 'INVALID_REQUEST'; end if;   -- say why it was rejected

  update public.payments set verified_by = auth.uid(), verified_at = now(), review_note = v_note where id = p_payment_id;
  if p_approve then
    perform public.finalize_payment(p_payment_id, null, v_p.amount_paise,
      jsonb_build_object('source', 'upi_manual', 'utr', v_p.utr, 'verified_by', auth.uid(), 'note', v_note));
  else
    perform public.fail_payment(p_payment_id, jsonb_build_object('source', 'upi_manual', 'utr', v_p.utr, 'rejected_by', auth.uid(), 'reason', v_note));
  end if;
  select * into v_p from public.payments where id = p_payment_id;

  perform public.log_admin_action(case when p_approve then 'payment.upi_confirm' else 'payment.upi_reject' end, 'payment', p_payment_id::text,
    jsonb_build_object('utr', v_p.utr, 'amount', v_p.amount_paise / 100, 'purpose', v_p.purpose, 'note', v_note));
  return v_p;
end $$;

revoke execute on function public.submit_upi_payment(public.payment_purpose, text, uuid, uuid, integer) from anon;
revoke execute on function public.admin_verify_upi_payment(uuid, boolean, text) from anon;
