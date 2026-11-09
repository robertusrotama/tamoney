-- Dompet Investasi Aktif: a 'stock' wallet points at the wallet holding its buying power (RDN) and owns stock positions.
-- Buying and selling are RPCs: they update the position and record the transfer to/from buying power in one transaction.

-- The owner-scoped FK keeps buying power inside the user's own wallets; null (every other type) skips it.
alter table public.wallets add column funding_wallet_id uuid;
alter table public.wallets add constraint wallets_funding_fk
  foreign key (funding_wallet_id, user_id) references public.wallets (id, user_id) on delete restrict;
alter table public.wallets add constraint wallets_funding_check
  check ((type = 'stock') = (funding_wallet_id is not null) and funding_wallet_id is distinct from id);
create index wallets_funding_idx on public.wallets (funding_wallet_id, user_id);

create table public.holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  wallet_id uuid not null,
  symbol text not null check (symbol ~ '^[A-Z]{4,5}$'),
  shares bigint not null check (shares > 0), -- lembar; 1 lot = 100
  avg_price bigint not null check (avg_price > 0), -- per lembar, whole rupiah
  last_price bigint check (last_price > 0),
  last_price_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (wallet_id, user_id) references public.wallets (id, user_id) on delete restrict,
  unique (wallet_id, symbol)
);
create index holdings_wallet_user_idx on public.holdings (wallet_id, user_id);
create index holdings_user_idx on public.holdings (user_id);

alter table public.holdings enable row level security;
create policy "own holdings" on public.holdings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.holdings from anon;
grant select, insert, update, delete on public.holdings to authenticated;

-- Buy: add to the position (weighted average price); unless p_use_buying_power is false (shares held before using TaMoney),
-- also move lots * 100 * price from the buying power wallet into the stock wallet.
create function public.holding_buy(p_wallet uuid, p_symbol text, p_lots bigint, p_price bigint, p_use_buying_power boolean, p_occurred_at timestamptz)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  w public.wallets;
  f public.wallets;
  h public.holdings;
  v_shares bigint := p_lots * 100;
begin
  if p_lots < 1 or p_price < 1 then raise exception 'jumlah atau harga tidak valid'; end if;
  select * into w from public.wallets where id = p_wallet for update;
  if not found or w.type <> 'stock' or w.archived_at is not null then raise exception 'dompet saham tidak valid'; end if;
  if p_use_buying_power then
    select * into f from public.wallets where id = w.funding_wallet_id;
    if not found or f.archived_at is not null then raise exception 'dompet buying power diarsipkan'; end if;
  end if;

  select * into h from public.holdings where wallet_id = p_wallet and symbol = p_symbol for update;
  if found then
    update public.holdings
      set avg_price = round((h.shares::numeric * h.avg_price + v_shares::numeric * p_price) / (h.shares + v_shares)),
          shares = h.shares + v_shares
      where id = h.id;
  else
    insert into public.holdings (wallet_id, symbol, shares, avg_price) values (p_wallet, p_symbol, v_shares, p_price);
  end if;

  if p_use_buying_power then
    insert into public.transactions (kind, amount, wallet_id, to_wallet_id, note, occurred_at)
    values ('transfer', v_shares * p_price, f.id, p_wallet,
            'Beli ' || p_symbol || ' ' || p_lots::text || ' lot @' || replace(to_char(p_price, 'FM999,999,999,999'), ',', '.'), p_occurred_at);
  end if;
end;
$$;

-- Sell: take lots out of the position (average price stays; the row goes when nothing is left) and move the proceeds
-- from the stock wallet back to the buying power wallet.
create function public.holding_sell(p_holding uuid, p_lots bigint, p_price bigint, p_occurred_at timestamptz)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  h public.holdings;
  w public.wallets;
  f public.wallets;
  v_shares bigint := p_lots * 100;
begin
  if p_lots < 1 or p_price < 1 then raise exception 'jumlah atau harga tidak valid'; end if;
  select * into h from public.holdings where id = p_holding for update;
  if not found then raise exception 'posisi tidak ditemukan'; end if;
  if v_shares > h.shares then raise exception 'jumlah jual melebihi kepemilikan'; end if;
  select * into w from public.wallets where id = h.wallet_id;
  select * into f from public.wallets where id = w.funding_wallet_id;
  if not found or f.archived_at is not null then raise exception 'dompet buying power diarsipkan'; end if;

  if v_shares = h.shares then
    delete from public.holdings where id = h.id;
  else
    update public.holdings set shares = h.shares - v_shares where id = h.id;
  end if;

  insert into public.transactions (kind, amount, wallet_id, to_wallet_id, note, occurred_at)
  values ('transfer', v_shares * p_price, w.id, f.id,
          'Jual ' || h.symbol || ' ' || p_lots::text || ' lot @' || replace(to_char(p_price, 'FM999,999,999,999'), ',', '.'), p_occurred_at);
end;
$$;

revoke execute on function public.holding_buy(uuid, text, bigint, bigint, boolean, timestamptz) from public, anon;
grant execute on function public.holding_buy(uuid, text, bigint, bigint, boolean, timestamptz) to authenticated;
revoke execute on function public.holding_sell(uuid, bigint, bigint, timestamptz) from public, anon;
grant execute on function public.holding_sell(uuid, bigint, bigint, timestamptz) to authenticated;
