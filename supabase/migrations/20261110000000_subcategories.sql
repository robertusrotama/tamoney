-- Subcategories: the words offered as Catatan chips for a category (Pengaturan → Kategori).
-- They are not attached to transactions; a transaction keeps only its category and its free-text note.
create table public.subcategories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  category_id uuid not null,
  name text not null check (char_length(name) between 1 and 50),
  created_at timestamptz not null default now(),
  unique (category_id, name),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade
);
create index subcategories_user_idx on public.subcategories (user_id);

alter table public.subcategories enable row level security;
create policy "own subcategories" on public.subcategories for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.subcategories from anon;
grant select, insert, update, delete on public.subcategories to authenticated;

-- The chips that used to be hard-coded in the app, matched to a user's categories by icon (so a renamed category still gets them).
create function public.seed_default_subcategories(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.subcategories (user_id, category_id, name, created_at)
  select c.user_id, c.id, d.name, now() + d.n * interval '1 millisecond'
  from public.categories c
  join (
    select s.icon, w.name, w.n
    from (values
      ('restaurant', array['Sarapan', 'Makan siang', 'Makan malam', 'Kopi', 'Jajan']),
      ('directions_car', array['Bensin', 'Ojek online', 'Parkir', 'Tol']),
      ('shopping_bag', array['Belanja bulanan', 'Sayur & buah', 'Kebutuhan rumah', 'Pakaian']),
      ('bolt', array['Listrik', 'Air', 'Internet', 'Pulsa']),
      ('movie', array['Nonton', 'Langganan streaming', 'Game', 'Liburan']),
      ('medical_services', array['Obat', 'Dokter', 'Vitamin']),
      ('payments', array['Gaji bulanan', 'Lembur']),
      ('redeem', array['THR', 'Bonus kinerja']),
      ('trending_up', array['Dividen', 'Bunga deposito', 'Reksa dana'])
    ) s(icon, names), unnest(s.names) with ordinality w(name, n)
  ) d on d.icon = c.icon
  where c.user_id = p_user
  on conflict do nothing;
$$;
revoke execute on function public.seed_default_subcategories(uuid) from public, anon, authenticated;

select public.seed_default_subcategories(user_id) from (select distinct user_id from public.categories) u;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'display_name');

  insert into public.categories (user_id, kind, name, icon) values
    (new.id, 'expense', 'Makan & Minum', 'restaurant'),
    (new.id, 'expense', 'Transportasi', 'directions_car'),
    (new.id, 'expense', 'Belanja', 'shopping_bag'),
    (new.id, 'expense', 'Tagihan & Utilitas', 'bolt'),
    (new.id, 'expense', 'Hiburan', 'movie'),
    (new.id, 'expense', 'Kesehatan', 'medical_services'),
    (new.id, 'expense', 'Lainnya', 'more_horiz'),
    (new.id, 'income', 'Gaji', 'payments'),
    (new.id, 'income', 'Bonus', 'redeem'),
    (new.id, 'income', 'Hasil Investasi', 'trending_up'),
    (new.id, 'income', 'Lainnya', 'more_horiz');

  perform public.seed_budget(new.id);
  perform public.seed_default_subcategories(new.id);
  return new;
end;
$$;
