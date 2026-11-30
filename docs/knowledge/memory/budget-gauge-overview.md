---
title: Redesign Rencana Budget (Gauge Tersegmen & Kartu Meteran)
tags: [tamoney, budget, rencana, design]
type: decision
updated: 2026-11-30
---

# Redesign Rencana Budget (Gauge Tersegmen & Kartu Meteran)

Kolom kiri **Rencana → Budget** (`components/plan/BudgetOverview.tsx` + `lib/budget-gauge.ts`) menggantikan `BudgetSummary` dan `PosChip` lama di `components/plan/RencanaView.tsx`:
1. **Header sejajar:** judul bulan (`budget.monthLabel`), pagination periode (`‹` `›`), serta tombol ubah (`SalaryButton`) dan hapus (`DeleteSalaryButton`) dalam satu baris atas.
2. **Spidometer 180° tersegmen (`buildGaugeSegments`):** menampilkan hingga 5 segmen (4 pos pengeluaran terbesar + `Lainnya` bila >5 pos terpakai) dengan tooltip hover/fokus gaya pie chart (titik warna, nama pos, nominal, persentase) dan angka sisa (`budget.leftover`) di tengah lengkung.
3. **Daftar pos adaptif:** di desktop tampil sebagai kartu `rounded-[16px]` dengan meteran pill vertikal 36 segmen (`filledTicks`), persentase, dan nominal; di HP menyusut menjadi strip chip horizontal (`rounded-full`) berisi ikon dan nama pos agar detail pos di bawahnya langsung terlihat.

## Why

- Menyatukan ringkasan periode dan pemilih pos dalam satu hirarki visual yang tenang tanpa daftar legenda duplikat.
- Tooltip hover bergaya pie chart menjaga spidometer tetap bersih sambil memberi detail nominal per pos saat disentuh/diarahkan.
- Membedakan tampilan chip ringkas di HP vs kartu bermeteran di desktop mencegah daftar panjang mendorong panel detail terlalu jauh ke bawah layar kecil.

## How to apply

- Perhitungan segmen busur 180° dan jumlah batang terisi berada di fungsi murni `lib/budget-gauge.ts` (diuji di `lib/budget-gauge.test.ts`).
- Gunakan `max-md:rounded-full md:rounded-[16px]` agar radius chip HP tidak menimpa kartu desktop, dan posisikan overlay pusat spidometer dengan CSS Grid (`col-start-1 row-start-1`) di dalam `FlipPanel` (`preserve-3d`).
- Lihat juga [[budget-payday-pos]] dan [[design-system]].
