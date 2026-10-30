-- Pengaturan → Dompet default: preselected as the source in Catat (expense, income, transfer).
-- Wallets are archived, never deleted; "set null" only guards against a hard delete.
alter table public.profiles
  add column default_wallet_id uuid references public.wallets on delete set null;
