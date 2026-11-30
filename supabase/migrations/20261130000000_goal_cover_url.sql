-- Optional Unsplash cover photo URL for savings goals.
alter table public.goals
  add column if not exists cover_url text
  check (cover_url is null or cover_url like 'https://images.unsplash.com/%');
