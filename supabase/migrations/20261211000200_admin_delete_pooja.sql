-- =====================================================================================
-- Admin: permanently delete a pooja that has never been booked (test or mistaken entries).
-- Booked poojas can only be deactivated, so booking / payment / review history stays intact.
-- =====================================================================================
create or replace function public.admin_delete_pooja(p_pooja_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_p public.poojas;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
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

revoke execute on function public.admin_delete_pooja(uuid) from anon;
