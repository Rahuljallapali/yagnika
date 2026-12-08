-- =====================================================================================
-- Variable-length / variable-price poojas and the customer helpline
--
--  * poojas.duration_max_minutes: for poojas whose length depends on the rituals chosen
--    (e.g. Shanti poojas: 1–3 hours). Bookings reserve the Pandit for the longer time.
--  * poojas.price_varies: base_dakshina is a starting price ("₹5,000 onwards"); the Pandit
--    confirms the final dakshina after understanding the requirement.
--  * platform_settings.helpline_*: a Yagnika helpline shown on the site for poojas that are
--    not listed (this is Yagnika's own number — devotee/Pandit numbers stay private).
-- =====================================================================================

alter table public.poojas
  add column duration_max_minutes integer,
  add column price_varies boolean not null default false,
  add constraint poojas_duration_max_check
    check (duration_max_minutes is null or (duration_max_minutes > duration_minutes and duration_max_minutes <= 720));

alter table public.platform_settings
  add column helpline_phone    text check (helpline_phone is null or helpline_phone ~ '^(\+91)?[0-9]{10,11}$'),
  add column helpline_whatsapp boolean not null default true,     -- the helpline number also takes WhatsApp messages
  add column helpline_hours    jsonb not null default '{}'::jsonb check (jsonb_typeof(helpline_hours) = 'object');  -- {"en": "9 am – 8 pm", "te": "...", "hi": "..."}

-- -------------------------------------------------------------------------------------
-- Admin: set the final dakshina on a booking (e.g. after the Pandit confirms the rituals for a
-- "₹5,000 onwards" pooja). Recomputes the total and payment status; never below what was paid.
-- -------------------------------------------------------------------------------------
create or replace function public.admin_set_booking_dakshina(p_booking_id uuid, p_dakshina integer, p_note text default null)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare v_b public.bookings; v_total integer; v_old integer;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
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

revoke execute on function public.admin_set_booking_dakshina(uuid, integer, text) from anon;
