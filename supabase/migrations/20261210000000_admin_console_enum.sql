-- New enum values must be committed before they can be used, so they get their own migration.
-- SUSPENDED: an approved Pandit taken off the platform by Admin (reversible).
alter type public.verification_status add value if not exists 'SUSPENDED';
