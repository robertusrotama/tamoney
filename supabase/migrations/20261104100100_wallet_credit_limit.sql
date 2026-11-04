-- Credit limit of a credit card / Pay Later wallet. Null = not filled in (and for every other wallet type).
-- Balances stay derived from transactions; "used" is read from the (negative) balance, "available" = limit - used.
alter table public.wallets
  add column credit_limit bigint check (credit_limit is null or (credit_limit >= 0 and credit_limit <= 1000000000000));
