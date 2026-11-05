-- Username (optional): set or changed in Pengaturan, usable at login besides the e-mail.
-- Stored lowercase, so uniqueness is case-insensitive. No "@", so it can never be mistaken for an e-mail.
alter table public.profiles
  add column username text constraint profiles_username_format check (username ~ '^[a-z0-9_.]{3,20}$');
create unique index profiles_username_key on public.profiles (username);

-- Login by username: the server action resolves it to the account's e-mail, then signs in with e-mail + password.
-- security definer because anon cannot read profiles/auth.users; it returns nothing but one e-mail for one exact username.
create function public.login_email(p_username text) returns text
language sql stable security definer set search_path = '' as $$
  select u.email::text
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.username = lower(trim(p_username));
$$;

revoke all on function public.login_email(text) from public;
grant execute on function public.login_email(text) to anon, authenticated;
