-- =====================================================================================
-- Admin two-step sign-in: password (or email code) + authenticator app (TOTP)
--
-- Admin powers (every RLS policy and RPC that checks is_admin()) now require a session that has
-- completed the authenticator step: JWT claim aal = 'aal2'. An admin who has only signed in with a
-- password / email code (aal1) can enrol an authenticator and verify it, but can't read or change
-- anything admin-only until they do.
--
-- platform_settings.admin_mfa_required (default true) exists so LOCAL demo data can switch it off
-- (seed_demo.sql). Changing it needs admin powers — i.e. an aal2 session when it is on.
-- Recovery if an admin loses their authenticator (project owner, Supabase SQL Editor):
--   delete from auth.mfa_factors where user_id = (select id from auth.users where email = '<admin email>');
-- =====================================================================================

alter table public.platform_settings
  add column admin_mfa_required boolean not null default true;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'ADMIN')
     and (
       coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
       or not coalesce((select admin_mfa_required from public.platform_settings where id = 1), true)
     );
$$;

-- What the admin login / gate needs to know about the signed-in account.
create or replace function public.my_admin_security()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'is_admin_role', exists (select 1 from public.profiles where id = auth.uid() and role = 'ADMIN'),
    'aal', coalesce(auth.jwt() ->> 'aal', 'aal1'),
    'mfa_required', coalesce((select admin_mfa_required from public.platform_settings where id = 1), true),
    'verified_factors', (select count(*) from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'),
    'has_password', exists (select 1 from auth.users u where u.id = auth.uid() and coalesce(u.encrypted_password, '') <> '')
  );
$$;

revoke execute on function public.my_admin_security() from anon;
