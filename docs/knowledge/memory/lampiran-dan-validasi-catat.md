---
title: Lampiran transaksi & validasi form Catat
tags: [catat, transaksi, storage, form]
type: decision
updated: 2026-11-09
---

**Lampiran (opsional)** di form Catat/Ubah pengeluaran & pemasukan (`components/transactions/Attachments.tsx`): maks 4 foto/PDF. Foto dikecilkan di browser (1600px JPEG) sebelum dikirim; file ikut POST form (`files`), lampiran lama yang masih dipertahankan dikirim sebagai `keep`. Server action `saveTransaction` mengunggah ke bucket privat **`tx-attachments`** (`<user_id>/<uuid>.<ext>`), menyimpan path di `transactions.attachments text[]`, menghapus file yang dibuang user, dan `deleteTransaction` ikut menghapus filenya. Membuka lampiran lama = `attachmentUrl(path)` (signed URL 5 menit). Batas bersama di `lib/attachments.ts` (4 file, 2 MB/file, 3,5 MB total — body server action diset 4 MB di `next.config.ts`). TxCard menampilkan ikon klip bila ada lampiran. Transfer belum punya lampiran. Migrasi `20261111000000_tx_attachments.sql` (sudah diterapkan ke DB bersama).

**Validasi:** setelah user menekan Simpan dengan field wajib kosong (nominal, dompet, kategori; Transfer: nominal, dari, ke), field itu diberi outline merah + pesan ("Isi nominal", "Pilih dompet", "Pilih kategori"); hilang sendiri begitu diisi. Lewat prop `error` di `Field` dan `AmountDisplay`; form ber-`data-invalid` discroll ke field pertama yang kosong.

**Why:** user ingin menyimpan struk/bukti di transaksi, dan minta kolom yang belum diisi terlihat jelas saat Simpan.

**How to apply:** field wajib baru → tambahkan ke `miss` di `TxForm`/`TransferForm` dan beri `error` pada `Field`-nya. Lihat juga [[database]].
