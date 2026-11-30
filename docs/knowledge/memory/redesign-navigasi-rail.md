---
title: Redesign Navigasi Shell Desktop (Rail Kiri + Sub-Nav Atas + Gradient Canvas)
tags: [tamoney, design, navigation, layout]
type: decision
updated: 2026-11-30
---

# Redesign Navigasi Shell Desktop (Rail Kiri + Sub-Nav Atas + Gradient Canvas)

Pada desktop (`≥ 768px`), shell navigasi TaMoney dipindahkan dari kartu nav di dalam kolom kiri menjadi tiga elemen mengambang di atas kanvas bergradien pastel lembut (`--c-canvas-bg`):

1. **Top Bar 3 kolom (`DesktopTopBar` di `components/shell/Nav.tsx`):**
   - Kiri: logo TaMoney (`/`).
   - Tengah (`SubNav`): pil sub-menu rute aktif (`Rencana`: `Budget · Goals · Tagihan`; `Dompet`: `Saving · Credits · Other`; `Investasi`: `Portofolio · Investasi · Insight`; disembunyikan di `Riwayat` dan `Pengaturan`), ditentukan oleh helper murni `subNavFor(path, tab)` di `components/shell/active.ts` dan disinkronkan via `window.history.replaceState` ke `?tab=`.
   - Kanan: pil notifikasi (`Notifications`) + avatar akun (`AccountMenu` di `components/shell/AccountMenu.tsx`) yang membuka dropdown kaca `HeaderPanel` (Pengaturan & Keluar).
2. **Rail Ikon Vertikal Kiri (`SideRail` di `components/shell/Nav.tsx`):** 4 menu utama (`Riwayat`, `Rencana`, `Dompet`, `Investasi`) hanya berupa ikon dengan indikator aktif `motion/react` (`layoutId="rail-pill"`, warna monokrom `bg-on-surface` / `text-card`).
3. **Kartu Saldo (`BalanceCard` di `components/shell/ProfileAccordion.tsx`):** kolom kiri `row-start-1` hanya menampilkan saldo total + tombol mata sembunyikan saldo; profil dan notifikasi tidak lagi ada di kartu ini pada desktop. Grid halaman berbingkai disederhanakan dari 4 baris menjadi 3 baris (`auto_minmax(0,1fr)_auto`) dengan lebar kontainer `max-w-[1200px]`.
4. **Mobile (`< 768px`) tidak berubah:** tetap memakai `ProfileAccordion`, tab sub-menu internal (`md:hidden`), dan bottom `TabBar` + tombol `+` ([[mobile-fab-bottom-nav]]).

## Why

- Memisahkan navigasi primer (rail kiri) dan sub-menu halaman (pil tengah atas) mengurangi tumpukan kartu di kolom kiri, memberi ruang vertikal lebih lega untuk panel utama (`For You`, tumpukan dompet, pos budget, goals, tagihan), dan mendekati tata letak dashboard modern yang ringan.
- Menaruh profil dan notifikasi di pojok kanan atas mengikuti konvensi web desktop sehingga kartu saldo di kiri fokus pada informasi finansial.
- Menyinkronkan `SubNav` lewat `?tab=` + `history.replaceState` menjaga kesederhanaan tanpa perlu React Context tambahan.

## How to apply

- Setiap halaman berbingkai baru memakai grid 3 baris di desktop: `md:col-start-1 md:row-start-2` (panel kiri), `md:col-start-1 md:row-start-3` (tombol CTA bawah), dan `md:col-start-2 md:row-span-3 md:row-start-1` (kolom kanan), termasuk file `loading.tsx`-nya.
- Bila rute baru memiliki sub-menu horizontal, daftarkan di `subNavFor()` pada `components/shell/active.ts` (beserta unit test di `components/shell/active.test.ts`) dan sembunyikan tab internalnya di desktop dengan `md:hidden`.
- Lihat juga [[design-system]], [[screens]], dan [[redesign-kartu-bertumpuk]].
