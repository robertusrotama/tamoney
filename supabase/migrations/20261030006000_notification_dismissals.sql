-- Notifications the user dismissed ("Hapus"). Keyed by the notice id (e.g. bill-<id>, owed-<id>), so a dismissed
-- notice stays hidden across sessions and devices until the user keeps it hidden or it is resolved elsewhere.
create table public.notification_dismissals (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  notice_id text not null check (char_length(notice_id) between 1 and 120),
  dismissed_at timestamptz not null default now(),
  primary key (user_id, notice_id)
);

alter table public.notification_dismissals enable row level security;

create policy "own notification dismissals" on public.notification_dismissals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.notification_dismissals from anon;
grant select, insert, delete on public.notification_dismissals to authenticated;
