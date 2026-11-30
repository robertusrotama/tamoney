-- Dompet order the user picks by dragging cards. New wallets start at the end of their group (the default is huge; ties fall back to created_at).
alter table public.wallets add column sort_order integer not null default 2147483647;
