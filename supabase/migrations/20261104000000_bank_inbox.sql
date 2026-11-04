-- Auto-catat from bank emails (Pintasan email). Spec: docs/superpowers/specs/2026-11-04-bank-email-autocatat-design.md

create table public.bank_inbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  email_hash text not null,
  sender text not null check (char_length(sender) <= 200),
  raw_text text not null default '',
  parsed boolean not null,
  kind public.tx_kind check (kind in ('income', 'expense')),
  amount bigint check (amount > 0 and amount <= 1000000000000),
  merchant text check (char_length(merchant) <= 100),
  occurred_at timestamptz,
  wallet_id uuid,
  maybe_transfer boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'saved', 'dismissed')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, email_hash),
  foreign key (wallet_id, user_id) references public.wallets (id, user_id) on delete set null (wallet_id)
);

create index bank_inbox_pending_idx on public.bank_inbox (user_id, created_at desc) where status = 'pending';
create index bank_inbox_wallet_idx on public.bank_inbox (wallet_id);

create table public.merchant_rules (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  merchant text not null check (char_length(merchant) between 1 and 100),
  category_id uuid not null,
  wallet_id uuid not null,
  primary key (user_id, merchant),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade,
  foreign key (wallet_id, user_id) references public.wallets (id, user_id) on delete cascade
);

create index merchant_rules_category_idx on public.merchant_rules (category_id);
create index merchant_rules_wallet_idx on public.merchant_rules (wallet_id);

alter table public.bank_inbox enable row level security;
alter table public.merchant_rules enable row level security;
create policy "own inbox" on public.bank_inbox for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rules" on public.merchant_rules for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.bank_inbox, public.merchant_rules from anon;
grant select, insert, update, delete on public.bank_inbox, public.merchant_rules to authenticated;

/*
 * Ingests one bank email for the owner of p_token (no session: the token is the credential).
 * Duplicate hash -> ignored. Known merchant + clear wallet + not a possible transfer -> recorded as a
 * transaction. Everything else (new merchant, parse failure, p_kind null) -> bank_inbox for review.
 */
create function public.pintasan_email_ingest(
  p_token text,
  p_hash text,
  p_sender text,
  p_raw text,
  p_kind public.tx_kind,
  p_amount bigint,
  p_merchant text,
  p_occurred_at timestamptz,
  p_wallets text[],
  p_maybe_transfer boolean
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_wallet_id uuid;
  v_wallet_name text;
  v_rule_category uuid;
  v_category_name text;
begin
  update public.api_tokens
     set last_used_at = now()
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
  returning user_id into v_user;
  if v_user is null then
    return jsonb_build_object('error', 'token');
  end if;

  -- lazy retention: raw text is dropped 90 days after review
  update public.bank_inbox set raw_text = ''
   where user_id = v_user and reviewed_at < now() - interval '90 days' and raw_text <> '';

  if exists (select 1 from public.bank_inbox where user_id = v_user and email_hash = p_hash) then
    return jsonb_build_object('status', 'duplicate');
  end if;

  if p_kind is not null and (p_kind = 'transfer' or p_amount is null) then
    return jsonb_build_object('error', 'kind');
  end if;

  if p_kind is not null then
    select w.id, w.name into v_wallet_id, v_wallet_name
      from public.wallets w
     where w.user_id = v_user and w.archived_at is null and lower(w.name) = any (p_wallets)
     order by array_position(p_wallets, lower(w.name))
     limit 1;

    if v_wallet_id is not null and not p_maybe_transfer and p_merchant is not null then
      select r.category_id into v_rule_category
        from public.merchant_rules r
        join public.categories c on c.id = r.category_id and c.user_id = r.user_id
       where r.user_id = v_user and r.merchant = p_merchant and c.kind::text = p_kind::text;
      if v_rule_category is not null then
        insert into public.transactions (user_id, kind, amount, wallet_id, category_id, note, occurred_at)
        values (v_user, p_kind, p_amount, v_wallet_id, v_rule_category, left(p_merchant, 200), coalesce(p_occurred_at, now()));
        select name into v_category_name from public.categories where id = v_rule_category;
        -- keep a trace so the same email is never recorded twice
        insert into public.bank_inbox (user_id, email_hash, sender, parsed, kind, amount, merchant, occurred_at, wallet_id, status, reviewed_at)
        values (v_user, p_hash, left(p_sender, 200), true, p_kind, p_amount, p_merchant, p_occurred_at, v_wallet_id, 'saved', now());
        return jsonb_build_object('status', 'saved', 'kind', p_kind, 'amount', p_amount,
                                  'category', v_category_name, 'wallet', v_wallet_name);
      end if;
    end if;
  end if;

  insert into public.bank_inbox (user_id, email_hash, sender, raw_text, parsed, kind, amount, merchant, occurred_at, wallet_id, maybe_transfer)
  values (v_user, p_hash, left(p_sender, 200), left(p_raw, 20000), p_kind is not null, p_kind, p_amount,
          left(p_merchant, 100), p_occurred_at, v_wallet_id, coalesce(p_maybe_transfer, false));
  return jsonb_build_object('status', 'inbox');
end;
$$;

-- Callable with the publishable key (the Shortcut has no session); the token is the credential.
-- Intentional: Supabase advisor 0028 flags this; signed-in sessions never need it, so anon only.
revoke execute on function public.pintasan_email_ingest(text, text, text, text, public.tx_kind, bigint, text, timestamptz, text[], boolean) from public, authenticated;
grant execute on function public.pintasan_email_ingest(text, text, text, text, public.tx_kind, bigint, text, timestamptz, text[], boolean) to anon;

/*
 * Saves a reviewed inbox item as a transaction (security invoker: RLS keeps it to the caller's rows).
 * p_to_wallet set -> transfer (no category, no rule). Otherwise an expense/income, and the merchant
 * becomes a rule so the next email from it is recorded without review.
 */
create function public.bank_inbox_save(
  p_id uuid,
  p_kind public.tx_kind,
  p_wallet uuid,
  p_to_wallet uuid,
  p_category uuid
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_item public.bank_inbox;
begin
  select * into v_item from public.bank_inbox where id = p_id and status = 'pending' and amount is not null;
  if v_item.id is null then
    raise exception 'inbox item not found';
  end if;

  if p_to_wallet is not null then
    insert into public.transactions (kind, amount, wallet_id, to_wallet_id, note, occurred_at)
    values ('transfer', v_item.amount, p_wallet, p_to_wallet, left(v_item.merchant, 200), coalesce(v_item.occurred_at, now()));
  else
    insert into public.transactions (kind, amount, wallet_id, category_id, note, occurred_at)
    values (p_kind, v_item.amount, p_wallet, p_category, left(v_item.merchant, 200), coalesce(v_item.occurred_at, now()));
    if coalesce(v_item.merchant, '') <> '' then
      insert into public.merchant_rules (merchant, category_id, wallet_id)
      values (v_item.merchant, p_category, p_wallet)
      on conflict (user_id, merchant) do update set category_id = excluded.category_id, wallet_id = excluded.wallet_id;
    end if;
  end if;

  update public.bank_inbox set status = 'saved', reviewed_at = now() where id = p_id;
end;
$$;

revoke execute on function public.bank_inbox_save(uuid, public.tx_kind, uuid, uuid, uuid) from public, anon;
grant execute on function public.bank_inbox_save(uuid, public.tx_kind, uuid, uuid, uuid) to authenticated;
