-- New payment purpose for Samagri shop orders. Kept in its own migration because a value added
-- to an enum cannot be used in the same transaction that adds it.
alter type public.payment_purpose add value if not exists 'SAMAGRI_ORDER';
