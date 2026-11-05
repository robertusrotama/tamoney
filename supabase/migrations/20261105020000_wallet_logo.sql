-- Optional bank / e-money logo on a wallet card. Key = file name in public/logos/<key>.svg (see lib/bank-logos.ts).
alter table public.wallets
  add column logo text check (logo ~ '^[a-z0-9-]{1,60}$');
