-- Demo accounts for LOCAL development only. Never run this on a hosted/production project.
-- Applied automatically by `supabase db reset` (see [db.seed] in config.toml).

-- =====================================================================================
-- LOCAL DEMO ACCOUNTS (supabase db reset only — seed.sql is not applied to hosted projects
-- by `supabase db push`). Sign in with Email OTP; codes appear in Mailpit at
-- http://127.0.0.1:54324
--   admin@example.com      → ADMIN
--   devotee@example.com    → USER (Devotee) in Jayanagar, Bengaluru
--   pandit.raghav@example.com, pandit.venkat@example.com → active, verified, paid PRIESTS
--   pandit.mukund@example.com → PRIEST awaiting payment + verification
-- =====================================================================================
do $$
declare
  v_users jsonb := '[
    {"id":"a0000000-0000-4000-8000-000000000001","email":"admin@example.com","name":"Yagnika Admin"},
    {"id":"a0000000-0000-4000-8000-000000000002","email":"devotee@example.com","name":"Ananya Rao"},
    {"id":"a0000000-0000-4000-8000-000000000003","email":"pandit.raghav@example.com","name":"Pt. Raghavendra Sharma"},
    {"id":"a0000000-0000-4000-8000-000000000004","email":"pandit.venkat@example.com","name":"Pt. Venkatesha Bhat"},
    {"id":"a0000000-0000-4000-8000-000000000005","email":"pandit.mukund@example.com","name":"Pt. Mukund Joshi"}
  ]';
  u jsonb;
begin
  for u in select * from jsonb_array_elements(v_users) loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', (u ->> 'id')::uuid, 'authenticated', 'authenticated',
      u ->> 'email', '', now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', u ->> 'name'),
      now(), now(), '', '', '', ''
    ) on conflict (id) do nothing;

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), (u ->> 'id')::uuid, u ->> 'id',
      jsonb_build_object('sub', u ->> 'id', 'email', u ->> 'email', 'email_verified', true),
      'email', now(), now(), now()
    ) on conflict do nothing;
  end loop;
end $$;

update public.profiles set role = 'ADMIN'  where id = 'a0000000-0000-4000-8000-000000000001';
update public.profiles set role = 'USER', phone = '9845012345' where id = 'a0000000-0000-4000-8000-000000000002';
update public.profiles set role = 'PRIEST' where id in ('a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000005');

insert into public.priests (
  id, full_name, phone, gotra, vedic_school, vedic_qualification, languages, specializations,
  years_experience, bio, base_city, base_lat, base_lng, service_radius_km,
  verification_status, verified_at, is_verified_paid, paid_at, rating_avg, rating_count, completed_count
) values
  ('a0000000-0000-4000-8000-000000000003', 'Pt. Raghavendra Sharma', '9880011223', 'Bharadwaja',
   'Sri Shankara Veda Pathashala, Sringeri', 'Krishna Yajurveda (Taittiriya), Kramanta', array['Sanskrit', 'Kannada', 'Hindi', 'English'],
   '{}', 18, 'Trained in the Sringeri parampara; specialises in homams and Rudrabhishekam with full Rudram–Chamakam.',
   'Bengaluru', 12.9306, 77.5835, 25, 'APPROVED', now(), true, now(), 0, 0, 0),
  ('a0000000-0000-4000-8000-000000000004', 'Pt. Venkatesha Bhat', '9900155667', 'Kashyapa',
   'Udupi Sri Krishna Matha Vidyapeetha', 'Rigveda (Shakala), Shrauta', array['Sanskrit', 'Kannada', 'Tulu', 'Telugu'],
   array['griha-pravesh', 'satyanarayana-puja', 'vastu-shanti', 'ganapati-homam'], 12,
   'Known for warm, explanatory Griha Pravesh and Satyanarayana ceremonies for families.',
   'Bengaluru', 13.0035, 77.5710, 20, 'APPROVED', now(), true, now(), 0, 0, 0),
  ('a0000000-0000-4000-8000-000000000005', 'Pt. Mukund Joshi', '9822033445', 'Vasishtha',
   'Vedashastrottejaka Sabha, Pune', 'Shukla Yajurveda (Madhyandina)', array['Sanskrit', 'Marathi', 'Hindi'],
   '{}', 7, 'Navagraha shanti and Vastu rituals as per the Madhyandina tradition.',
   'Bengaluru', 12.9719, 77.6412, 15, 'PENDING', null, false, null, 0, 0, 0)
on conflict (id) do nothing;

insert into public.addresses (user_id, label, contact_name, contact_phone, address_line, locality, city, pincode, lat, lng, is_default)
values ('a0000000-0000-4000-8000-000000000002', 'Home', 'Ananya Rao', '9845012345',
        '42, 3rd Cross, 9th Main, 4th Block', 'Jayanagar', 'Bengaluru', '560011', 12.9250, 77.5938, true)
on conflict do nothing;

-- LOCAL ONLY: let the demo admin use admin pages without an authenticator app (tests / demos).
-- Hosted projects keep the default (admin_mfa_required = true).
update public.platform_settings set admin_mfa_required = false where id = 1;
