-- Optional commercial brand SVG logo (Iconify) and Unsplash cover photo for recurring bills.
alter table public.bills
  add column if not exists logo_url text
    check (logo_url is null or logo_url like 'https://api.iconify.design/%'),
  add column if not exists cover_url text
    check (cover_url is null or cover_url like 'https://images.unsplash.com/%');
