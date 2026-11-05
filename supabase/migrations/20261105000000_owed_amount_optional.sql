-- "Tagih ke teman" without an amount: owed_amount = 0 means "tagih, nominal belum diisi". The amount is entered
-- when the friend pays (settle_owed p_amount) and then written back to owed_amount.
alter table public.transactions drop constraint transactions_owed_amount_check;
alter table public.transactions add constraint transactions_owed_amount_check check (owed_amount >= 0);

drop function public.settle_owed(uuid, uuid, timestamptz);
create function public.settle_owed(p_tx uuid, p_wallet uuid, p_occurred_at timestamptz, p_amount bigint default null) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  e public.transactions;
  paid bigint;
begin
  select * into e from public.transactions where id = p_tx and kind = 'expense' for update;
  if e.id is null or e.owed_amount is null then raise exception 'tagihan teman tidak ditemukan'; end if;
  if e.owed_settled_at is not null then raise exception 'sudah dibayar'; end if;
  paid := case when e.owed_amount > 0 then e.owed_amount else p_amount end;
  if paid is null or paid <= 0 then raise exception 'nominal belum diisi'; end if;
  if paid > e.amount then raise exception 'melebihi total'; end if;
  insert into public.transactions (kind, amount, wallet_id, category_id, note, occurred_at, reimburses_id)
  values ('income', paid, p_wallet, e.category_id,
          'Pengembalian' || coalesce(': ' || e.owed_note, ''), p_occurred_at, e.id);
  update public.transactions set owed_amount = paid, owed_settled_at = now() where id = e.id;
end;
$$;
revoke execute on function public.settle_owed(uuid, uuid, timestamptz, bigint) from public, anon;
grant execute on function public.settle_owed(uuid, uuid, timestamptz, bigint) to authenticated;
