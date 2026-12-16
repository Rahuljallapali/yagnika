-- =====================================================================================
-- Pandit profile gallery: up to 6 photos of poojas a Pandit has performed, shown on the
-- public profile. Photos live in the public `avatars` bucket under the Pandit's own folder
-- (`<uid>/gallery-<ts>.webp`, uploaded with the existing owner policies); the column keeps
-- their object paths, so the database can check each one really is the Pandit's own file.
-- =====================================================================================

alter table public.priests
  add column gallery text[] not null default '{}';
alter table public.priests
  add constraint priests_gallery_max check (cardinality(gallery) <= 6);

-- Public projection: the gallery is appended so the view can be replaced in place.
create or replace view public.priest_directory as
select p.id, p.full_name, pr.avatar_url, p.gotra, p.vedic_school, p.vedic_qualification,
       p.languages, p.specializations, p.years_experience, p.bio, p.base_city,
       p.service_radius_km, p.rating_avg, p.rating_count, p.completed_count,
       p.gallery
from public.priests p
join public.profiles pr on pr.id = p.id
where p.is_verified_paid and p.verification_status = 'APPROVED';

-- The Pandit sets the whole list (add, remove and reorder are one call).
create or replace function public.set_my_priest_gallery(p_paths text[])
returns text[] language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := auth.uid();
  v_paths text[] := coalesce(p_paths, '{}');
  v_path  text;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not exists (select 1 from public.priests where id = v_uid) then raise exception 'PRIEST_PROFILE_MISSING'; end if;
  if cardinality(v_paths) > 6 then raise exception 'GALLERY_FULL'; end if;
  foreach v_path in array v_paths loop
    if v_path !~ ('^' || v_uid::text || '/gallery-[A-Za-z0-9_.-]+$')
       or not exists (select 1 from storage.objects o where o.bucket_id = 'avatars' and o.name = v_path) then
      raise exception 'INVALID_PHOTO';
    end if;
  end loop;
  if (select count(distinct x) from unnest(v_paths) x) <> cardinality(v_paths) then raise exception 'INVALID_PHOTO'; end if;
  update public.priests set gallery = v_paths where id = v_uid;
  return v_paths;
end $$;

-- Admins take down an unsuitable photo (the file itself is deleted by the admin client).
create or replace function public.admin_remove_priest_photo(p_priest_id uuid, p_path text)
returns text[] language plpgsql security definer set search_path = public as $$
declare v_gallery text[];
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  update public.priests set gallery = array_remove(gallery, p_path)
   where id = p_priest_id
   returning gallery into v_gallery;
  if v_gallery is null then raise exception 'PRIEST_NOT_FOUND'; end if;
  perform public.log_admin_action('priest.photo_remove', 'priest', p_priest_id::text, jsonb_build_object('path', p_path));
  return v_gallery;
end $$;

revoke execute on function public.set_my_priest_gallery(text[]) from public, anon;
revoke execute on function public.admin_remove_priest_photo(uuid, text) from public, anon;
grant execute on function public.set_my_priest_gallery(text[]) to authenticated;
grant execute on function public.admin_remove_priest_photo(uuid, text) to authenticated;
