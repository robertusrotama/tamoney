-- A goal may keep its money in the wallet it's funded from: setor/tarik is then only an earmark,
-- recorded as a goal-tagged transfer from the wallet to itself (the balance nets to zero).
-- goal_withdraw says which way such a self-transfer goes; other transfers read direction from the wallets.
alter table public.transactions add column goal_withdraw boolean not null default false;

alter table public.transactions drop constraint transactions_check;
alter table public.transactions add constraint transactions_check check (
  (kind = 'transfer' and to_wallet_id is not null and (to_wallet_id <> wallet_id or goal_id is not null) and category_id is null)
  or (kind <> 'transfer' and category_id is not null and to_wallet_id is null)
);

alter table public.transactions add constraint transactions_goal_withdraw check (not goal_withdraw or goal_id is not null);
