---
title: Auto debet tagihan
tags: [tagihan, database, keputusan]
type: decision
updated: 2026-11-09
---

Tagihan punya checklist **Auto debet** (`bills.auto_debit`, form di `components/bills/BillForm.tsx`). Bila aktif, pengeluaran dicatat dari dompet tagihan pada tanggal jatuh tempo (WIB) dan `next_due` maju, persis seperti `pay_bill`.

Pencatatan dilakukan RPC `process_auto_debits()` (migration `20261109000000_bill_auto_debit`), dipanggil di `app/(app)/layout.tsx` setiap aplikasi dibuka, sebelum data dimuat. Hari yang terlewat (aplikasi tak dibuka) dicatat menyusul, masing-masing bertanggal jatuh temponya sendiri (maks 60 kali per tagihan). Dompet terarsip dilewati.

**Why:** tidak ada service-role key / cron di aplikasi, jadi pemicu "Hari H" memakai pemuatan aplikasi; hasil data tetap sama karena transaksi dibuat dengan tanggal jatuh tempo.

**How to apply:** pencatatan baru muncul saat aplikasi dibuka; kalau butuh real-time (tanpa membuka app), tambah job `pg_cron` yang memanggil versi `security definer` dengan `user_id` eksplisit. Mengaktifkan auto debet pada tagihan yang sudah terlambat langsung mencatat semua kejadian yang terlewat. Migration sudah diterapkan ke DB bersama (2026-11-09, lewat MCP Supabase project `lunelnmwgcccapnjolht`); `lib/planning.ts` membaca kolom `auto_debit`, jadi kode ini butuh migration itu. Lihat juga [[kartu-holo-dan-motif-figma]].
