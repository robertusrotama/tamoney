---
title: wallet-sort-order
tags: [tamoney, memory, dompet]
type: decision
updated: 2026-11-16
---

Dompet bisa diurutkan: **tahan kartu ~0,35 dtk lalu geser** (`components/wallets/SortableCard.tsx`). Urutan disimpan di `wallets.sort_order` (default `2147483647` = dompet baru di akhir; seri jatuh ke `created_at`) lewat server action `reorderWallets`. `getWallets` mengurutkan per tab (Saving, Credits, Other, lalu investasi) dan di dalam tab menurut `sort_order`, sehingga pilihan dompet di Catat, Transfer, dan Pengaturan ikut urutan Dompet.

**Why:** User ingin urutan dompet di Catat sama dengan di Dompet, dan bisa disusun sendiri (2026-11-16). Logika urut buatan sendiri (bukan `Reorder` dari motion): kartu bertumpuk dengan margin negatif membuat `Reorder` melompati beberapa slot sekaligus.

**How to apply:** Satu slot per `STRIP` (52px) yang digeser. Urutan baru dikirim per tab (indeks 0..n-1); tab lain tak tersentuh. Jangan urutkan wallet di tempat lain — cukup lewat `getWallets` / `inDompetOrder` (`lib/wallet-groups.ts`). Terkait [[dompet-saving-loan-other]].
