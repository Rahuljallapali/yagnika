-- Direct UPI payments (customer pays Yagnika's UPI ID / QR, Admin verifies). Own migration so the
-- new enum value is committed before it is used.
alter type public.payment_method add value if not exists 'UPI_MANUAL';
