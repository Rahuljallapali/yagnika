-- =====================================================================================
-- Admin can activate a Pandit without the joining fee (fee waiver), e.g. invited senior Pandits.
-- A Pandit is active when is_verified_paid AND verification_status = 'APPROVED'. Normally
-- is_verified_paid is set only by the Razorpay webhook (finalize_payment); this lets Admin set it
-- explicitly, recorded as a waiver and in the activity log.
-- =====================================================================================

alter table public.priests
  add column fee_waived     boolean not null default false,
  add column fee_waived_by  uuid references public.profiles (id) on delete set null,
  add column fee_waived_at  timestamptz;

create or replace function public.admin_activate_priest(p_priest_id uuid, p_note text default null)
returns public.priests language plpgsql security definer set search_path = public as $$
declare v_row public.priests; v_waived boolean;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into v_row from public.priests where id = p_priest_id for update;
  if v_row.id is null then raise exception 'PRIEST_PROFILE_MISSING'; end if;
  if v_row.verification_status::text = 'SUSPENDED' then raise exception 'INVALID_STATUS'; end if;   -- use Reinstate
  if public.is_blocked(p_priest_id) then raise exception 'ACCOUNT_BLOCKED'; end if;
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

revoke execute on function public.admin_activate_priest(uuid, text) from anon;
