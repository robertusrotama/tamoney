-- Lampiran transaksi (struk, bukti transfer): paths of files in the private bucket tx-attachments, "<user_id>/<uuid>.<ext>".
alter table public.transactions add column attachments text[] not null default '{}' check (cardinality(attachments) <= 4);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tx-attachments', 'tx-attachments', false, 4194304, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "own tx attachments" on storage.objects for all to authenticated
  using (bucket_id = 'tx-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'tx-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
