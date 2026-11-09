-- Six card artworks from Figma (CD - Cards Design) as extra wallet patterns. Keys must match components/wallets/style.ts.
alter table public.wallets drop constraint wallets_pattern_check;
alter table public.wallets add constraint wallets_pattern_check
  check (pattern in ('plain', 'mesh', 'lines', 'waves', 'rings', 'violet', 'magenta', 'emerald', 'sky', 'fluid', 'lagoon'));
