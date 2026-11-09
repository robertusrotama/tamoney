---
title: nav-tiga-menu
tags: [tamoney, memory]
type: decision
updated: 2026-11-04
---

(Sejak 2026-11-09 ada menu keempat, **Investasi** `/investasi` — [[dompet-investasi]].) Menu utama semula hanya tiga: **Analitik** (`/`), **Rencana** (`/rencana`), **Dompet** (`/dompet`). Budget menjadi tab di Rencana (Budget · Goals · Tagihan), dan Ringkasan digabung ke Analitik (heatmap, cari/filter, Pengeluaran | Pemasukan, Riwayat, Rekap di bawah). Di HP, tombol `+` bulat terpisah di kanan tab bar.

**Why:** User ingin akses cepat ke tanggal/bulan lewat heatmap dan navigasi yang lebih sederhana (2026-11-04).

**How to apply:** `/analitik` dan `/budget` hanya redirect (query terbawa lewat `lib/redirects.ts`); `/budget/[pos]` dan `/analitik/kategori/[id]` tetap. Menu aktif dan aksi tombol `+` per halaman ada di `components/shell/active.ts` (dites); tab Rencana bawaan Budget (`lib/plan-tab.ts`). Kartu rencana Ringkasan, "Hari Ini", dan Catat Cepat desktop dihapus. Lihat [[bank-email-autocatat]] untuk fitur lain di sesi yang sama, dan [[mobile-fab-bottom-nav]].
