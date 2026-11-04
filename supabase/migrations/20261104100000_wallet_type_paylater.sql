-- Pay Later gets its own wallet type (Loan tab on the Dompet page, next to credit cards).
-- Kept in its own migration: a new enum value cannot be used in the transaction that adds it.
alter type public.wallet_type add value if not exists 'paylater' after 'credit';
