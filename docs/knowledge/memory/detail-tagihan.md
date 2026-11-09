---
title: Detail tagihan
tags: [tagihan, rencana, desain]
type: decision
updated: 2026-11-09
---

Di Rencana → Tagihan, kolom kanan menampilkan **detail tagihan yang dipilih** di daftar kiri (`components/bills/BillDetail.tsx`): kartu ringkas (ikon, nama, status jatuh tempo, nominal besar, tombol **Bayar / Ubah / Lewati periode ini** setinggi sama), daftar info (jatuh tempo berikutnya, siklus + tanggalnya, dompet, kategori, pengingat, Auto debet), dan **Riwayat pembayaran** (tanggal, dompet, nominal). Arsipkan = ikon kanan atas kartu; **Ubah** membuka form di kolom yang sama (bukan modal), Batal kembali ke detail.

Riwayat = transaksi dengan `bill_id` tagihan itu, termasuk yang dicatat auto debet ([[tagihan-auto-debet]]), diambil `getBillPayments` (`lib/queries.ts`) di `app/(app)/rencana/page.tsx`. Tagihan yang dilewati tidak muncul (tidak ada transaksi).

**Why:** user ingin kolom kanan jadi detail tagihan yang sedang diklik, bukan satu baris saja.

**How to apply:** `BillRow` (`BillList.tsx`) dihapus; tambah info baru di array `info` pada `BillDetail`.
