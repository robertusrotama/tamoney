-- Auto debit for bills: when on, the expense is recorded from the bill's wallet on the due date (Asia/Jakarta).
alter table public.bills add column auto_debit boolean not null default false;

-- Records every auto-debit bill of the caller that has come due (including days missed while the app stayed closed,
-- each dated on its own due date) and advances next_due. Runs as the user (RLS), called when the app loads. Returns how many bills were charged.
create function public.process_auto_debits() returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  b public.bills;
  today date := (now() at time zone 'Asia/Jakarta')::date;
  n integer := 0;
begin
  for b in
    select bl.* from public.bills bl
    where bl.auto_debit and bl.archived_at is null and bl.next_due <= today
      and exists (select 1 from public.wallets w where w.id = bl.wallet_id and w.archived_at is null)
    for update of bl skip locked
  loop
    for i in 1..60 loop
      exit when b.next_due > today;
      insert into public.transactions (kind, amount, wallet_id, category_id, note, occurred_at, bill_id)
      values ('expense', b.amount, b.wallet_id, b.category_id, b.name, b.next_due::timestamp at time zone 'Asia/Jakarta', b.id);
      b.next_due := public.bill_next_due(b.cadence, b.due_day, b.next_due);
    end loop;
    update public.bills set next_due = b.next_due where id = b.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke execute on function public.process_auto_debits() from public, anon;
grant execute on function public.process_auto_debits() to authenticated;
