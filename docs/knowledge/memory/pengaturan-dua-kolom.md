---
title: pengaturan-dua-kolom
tags: [tamoney, memory, design]
type: decision
updated: 2026-11-09
---

Pengaturan (`/pengaturan`) dipindah ke bingkai bersama (`isFramed`) seperti Riwayat/Rencana/Dompet: kartu nav + kartu profil tetap, di bawahnya daftar kategori (Akun, Tampilan, Bahasa, Transaksi, Budget, Pintasan), di kanan isi kategori terpilih, meniru Settings iPad/Mac. Pilihan disimpan di `?tab=` (replaceState). Di HP: daftar dulu, ketuk → hanya isinya + tombol kembali.

**Why:** Halaman lama berupa satu kolom panjang yang tidak serasi dengan halaman berbingkai lain.

**How to apply:** Kategori baru = tambah ke `TABS` di `components/settings/SettingsView.tsx` dan satu pane di `app/(app)/pengaturan/page.tsx`. Pane berada di atas kartu putih, jadi grup memakai `bg-inset`, bukan `bg-card`. `/pengaturan/budget` hanya redirect ke `?tab=budget`. Lihat [[redesign-kartu-bertumpuk]] dan [[screens]].
