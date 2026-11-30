---
title: Sub-menu Dashboard di Analitik (Anti-Slop)
tags: [tamoney, analytics, dashboard, design]
type: decision
updated: 2026-11-30
---

# Sub-menu Dashboard di Analitik (Anti-Slop)

Menu utama Analitik (`/`) kini memiliki dua sub-menu pada pil tengah atas (`SubNav`, dan tab `md:hidden` di HP): **Riwayat** (bawaan, `?tab=riwayat`) dan **Dashboard** (`?tab=dashboard`), ditentukan lewat `homeTab()` di `lib/home-tab.ts` dan `subNavFor("/")` di `components/shell/active.ts`.

Tab **Dashboard** (`components/dashboard/DashboardView.tsx`) disusun dengan pendekatan anti-slop (`ENERGY 1 / RHYTHM 2 / MOTION 1–2`) menjadi **4 kartu terstruktur** di kolom kanan (kolom kiri tetap `BalanceCard` + `ForYouCard`/`CatatFlip` + `CatatButton`):
1. **Arus Kas & Tren Bulanan (`CashflowChart`):** Pemasukan, Pengeluaran (+ `Delta`), Arus Kas Bersih (+ rasio simpan), serta grafik batang 6/12 bulan dari `monthlyCashflow()` (`lib/dashboard.ts`).
2. **Kekayaan Bersih & Sebaran Aset:** Net Worth (`assetBreakdown()` — Saving + Tunai + Investasi pasif & saham − Kredit terpakai) dengan tautan langsung ke tab `/dompet` dan `/investasi`.
3. **Pengeluaran per Kategori:** `CategoryDonut` + 4 kategori teratas yang menaut ke `/analitik/kategori/[id]`.
4. **Rencana & Perlu Ditindak:** satu kartu terpadu berisi Budget periode ini (sisa, aman/hari, bar progres), Tagihan terdekat (`PayBillButton`), Goals aktif (`Ring` + `GoalMoneyButton`), dan Tagih ke teman (`SettleOwedButton`, hanya tampil jika ada).

## Why

- Menjadikan **Riwayat** tetap default menjaga kebiasaan pencatatan harian dan tautan filter lama (`/?dompet=...`) tetap bekerja langsung tanpa perubahan URL.
- Memadatkan dashboard menjadi 4 kartu yang tenang (bukan 8 kartu bento kecil) mencegah kebisingan visual dan kartu kosong pada pengguna yang belum memakai semua fitur rencana.
- Memanfaatkan `getPlanningState()` yang sudah di-`cache()` di `app/(app)/layout.tsx` dan `getActivityRows()` (ditambah `reimburses_id`) membuat Dashboard berjalan dengan **0 query DB tambahan**.

## How to apply

- Tambahan metrik Dashboard baru diletakkan sebagai fungsi murni + unit test di `lib/dashboard.ts` / `lib/dashboard.test.ts`.
- Setiap kartu baru wajib memakai token semantik TaMoney (datar, tanpa shadow/glow dekoratif, tanpa em dash, menghormati `Money sensitive`).
- Lihat juga [[redesign-navigasi-rail]] dan [[screens]].
