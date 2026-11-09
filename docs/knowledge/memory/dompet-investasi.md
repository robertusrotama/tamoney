---
title: dompet-investasi
tags: [tamoney, memory, investasi]
type: decision
updated: 2026-11-09
---

**Investasi** adalah menu sendiri (`/investasi`, sejajar Riwayat · Rencana · Dompet) berisi dua jenis dompet: **Investasi Pasif** (`investment`, dompet biasa — dipakai sebagai RDN/buying power) dan **Investasi Aktif** (`stock`, isinya posisi saham). Dompet `stock` menunjuk dompet pasangannya lewat `wallets.funding_wallet_id` (FK komposit `(id, user_id)`, wajib untuk `stock`, null untuk tipe lain).

Posisi saham ada di tabel `holdings` (`symbol`, `shares` = lembar, `avg_price`, `last_price`, `last_price_at`; 1 lot = 100 lembar; hanya saham BEI). **Beli/jual = RPC atomik** `holding_buy` / `holding_sell`: posisi diperbarui (harga rata-rata tertimbang; jual tidak mengubah rata-rata, baris hilang saat habis) dan dicatat **transfer** dari/ke dompet buying power. "Sudah kupegang sebelumnya" = tambah posisi tanpa memotong buying power. **Ubah/Hapus posisi** hanya koreksi data, tanpa transfer.

Nilai dompet `stock` = Σ(lembar × harga terakhir), bukan saldo dari view; `getWallets` mengisinya ke `Wallet.balance` (`invested` = modal), jadi `totalBalance` tidak berubah dan nilai portofolio ikut Saldo total.

**Harga:** `lib/stock-price.ts` memanggil Yahoo Finance (`…/v8/finance/chart/<KODE>.JK`) — gratis, tanpa API key, **tidak resmi**, tertunda ±10–15 menit untuk BEI. Route `GET /api/harga?s=BBCA,TLKM` (login wajib) men-cache ±60 dtk dan memperbarui `holdings.last_price`. Klien (`useQuotes`) mengambil sekali lalu tiap menit saat tab terlihat dan bursa buka (`lib/market-hours.ts`, Senin–Jumat 09:00–16:15 WIB). Gagal/ tutup → harga tersimpan terakhir ("Harga tidak terbarui" / "Pasar tutup").

**Why:** User punya saham di Ajaib dan ingin membandingkan harga belinya dengan harga sekarang tanpa API berbayar; buying power harus ikut bergerak seperti di Ajaib; menu sendiri supaya investasi tidak tercampur Dompet (2026-11-09).

**How to apply:** Rumus murni di `lib/portfolio.ts` (dites). Ganti sumber harga hanya di `lib/stock-price.ts` bila Yahoo berubah. Halaman Investasi memakai ulang `DompetView` dengan `scope="investasi"` dan tiga tab: **Investasi** (`investment`), **Portofolio** (`stock`), **Insight** (`investmentInsight` di `lib/portfolio.ts`, panel `InvestInsight`); form hanya menawarkan dua jenis investasi. **For You** (Riwayat) ikut punya dua halaman insight investasi (`components/analytics/ForYouInvestasi.tsx`: total + untung/rugi saham, saham paling kuat/lesu; harga tersimpan, bukan live); Dompet tidak lagi menampilkan `investment`/`stock` (grup `investasi` dan `portofolio` di `lib/wallet-groups.ts`; tab Other berisi `cash` + `other`). Dompet `stock` **tidak ada di pilihan Catat/Transfer/Dompet default** (`canTransact`) dan transfer Beli/Jual-nya tidak bisa diubah/dihapus manual (`touchesStock` di `TxActions`: koreksi lewat Jual/Hapus posisi); dompet berisi saldo tidak bisa diubah jadi `stock`, dan dompet buying power tidak bisa jadi `stock`/loan (`stockRetypeError`). Belum dijaga (ditunda): mengarsipkan dompet buying power, batas total transaksi sangat besar, hint buying power minus. Tidak ada fee, dividen, FIFO, atau saham AS. Lihat [[dompet-saving-loan-other]], [[transfer-not-income-expense]], [[wallet-archive-not-delete]], [[balance-from-view]], [[nav-tiga-menu]].
