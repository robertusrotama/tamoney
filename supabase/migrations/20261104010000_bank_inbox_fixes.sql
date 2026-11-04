-- Review fixes for 20261104000000_bank_inbox.sql.
-- 1) bank_inbox_save claims the pending row before inserting, so two concurrent saves cannot both record it.
-- 2) pintasan_email_ingest uses the wallet stored in the merchant rule (if still active) before matching by
--    bank name, so "next time it's automatic" holds even when the wallet isn't literally named like the bank.

create or replace function public.pintasan_email_ingest(
  p_token text, p_hash text, p_sender text, p_raw text, p_kind public.tx_kind, p_amount bigint,
  p_merchant text, p_occurred_at timestamptz, p_wallets text[], p_maybe_transfer boolean
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_wallet_id uuid;
  v_wallet_name text;
  v_rule_category uuid;
  v_rule_wallet uuid;
  v_category_name text;
begin
  update public.api_tokens
     set last_used_at = now()
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
  returning user_id into v_user;
  if v_user is null then
    return jsonb_build_object('error', 'token');
  end if;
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
    if not p_maybe_transfer and p_merchant is not null then
      select r.category_id, r.wallet_id into v_rule_category, v_rule_wallet
        from public.merchant_rules r
        join public.categories c on c.id = r.category_id and c.user_id = r.user_id
       where r.user_id = v_user and r.merchant = p_merchant and c.kind::text = p_kind::text;
      if v_rule_category is not null then
        select w.id, w.name into v_wallet_id, v_wallet_name
          from public.wallets w
         where w.id = v_rule_wallet and w.user_id = v_user and w.archived_at is null;
        if v_wallet_id is null then
          select w.id, w.name into v_wallet_id, v_wallet_name
            from public.wallets w
           where w.user_id = v_user and w.archived_at is null and lower(w.name) = any (p_wallets)
           order by array_position(p_wallets, lower(w.name))
           limit 1;
        end if;
      end if;
      if v_rule_category is not null and v_wallet_id is not null then
        insert into public.transactions (user_id, kind, amount, wallet_id, category_id, note, occurred_at)
        values (v_user, p_kind, p_amount, v_wallet_id, v_rule_category, left(p_merchant, 200), coalesce(p_occurred_at, now()));
        select name into v_category_name from public.categories where id = v_rule_category;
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

create or replace function public.bank_inbox_save(
  p_id uuid, p_kind public.tx_kind, p_wallet uuid, p_to_wallet uuid, p_category uuid
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_item public.bank_inbox;
begin
  -- claim first: a concurrent second save finds no pending row and fails
  update public.bank_inbox set status = 'saved', reviewed_at = now()
   where id = p_id and status = 'pending' and amount is not null
  returning * into v_item;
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
end;
$$;
