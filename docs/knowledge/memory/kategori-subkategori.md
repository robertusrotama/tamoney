---
title: kategori-subkategori
tags: [tamoney, memory, database]
type: decision
updated: 2026-11-10
---

Pengaturan → **Kategori**: user bisa menambah, mengganti nama/ikon, dan menghapus kategori, plus **subkategori** per kategori. Subkategori hanya jadi **chip rekomendasi di kolom Catatan** (Catat); transaksi tetap hanya menyimpan `category_id` dan catatan bebas. Tabel `subcategories` (FK komposit `(category_id, user_id)`, cascade, unik per kategori); `Category.subcategories` ikut di `getCategories` (embed PostgREST).

- Chip bawaan yang dulu di-hardcode (`BY_ICON`) kini di-seed ke DB oleh `seed_default_subcategories` (dicocokkan lewat ikon; dipanggil di migrasi dan di trigger `handle_new_user`). `lib/note-suggestions.ts` tinggal membaca subkategori kategori terpilih (atau kategori bawaan saat belum memilih).
- Kategori yang sudah dipakai transaksi/tagihan **tidak bisa dihapus** (FK `on delete restrict`); pesan error menjelaskan. Kategori pengeluaran baru belum masuk pos budget (muncul di "Belum masuk pos"; atur di Pengaturan → Budget).
- Ikon dipilih dari paket ikon yang ada (`ICON_CHOICES` di `components/ui/IconPicker.tsx`, kunci dari `Icon.tsx`).

**Why:** User ingin kata-kata rekomendasi Catatan bisa diatur sendiri, per kategori.

**How to apply:** Migrasi `20261110000000_subcategories.sql` harus diterapkan ke DB (MCP `apply_migration`) sebelum app berjalan: tanpa tabelnya `getCategories` gagal. Lihat [[pengaturan-dua-kolom]] dan [[database]].
