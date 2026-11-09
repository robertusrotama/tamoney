-- Active investment wallet (stock positions). Own file: a new enum value can't be used in the transaction that adds it.
alter type public.wallet_type add value if not exists 'stock' after 'investment';
