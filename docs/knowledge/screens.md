---
title: Screens
tags: [tamoney, design]
updated: 2026-10-29
---

# Screens

Semua layar memakai [[design-system]]. Shell: sidebar Liquid Glass mengambang & bisa diciutkan (≥ 768px) atau tab bar kapsul mengambang berisi Analitik · Rencana · Dompet + tombol `+` bulat terpisah di kanan (< 768px). Lihat [[mobile-fab-bottom-nav]].

## Analitik (beranda) → `/`
Menggantikan Ringkasan lama dan `/analitik` (dialihkan ke `/` dengan query terbawa). Lihat [[nav-tiga-menu]].
- Judul **Analitik** + tombol ikon donut → dialog **Kategori** (donut + peringkat, ketuk → deep dive).
- **Heatmap** 12 bulan (satu blok per bulan, minggu mulai Senin, geser ke samping): hari tanpa catatan abu-abu; ketuk tanggal = periode satu hari, ketuk nama bulan = bulan itu. Logika di `lib/heatmap.ts` (dites).
- Search bar; filter **Kategori** & **Dompet** & **Jenis**; bar periode **Mingguan · Bulanan · Tahunan · Rentang** + ‹ label › (`lib/period.ts`, dites). Perbandingan selalu vs periode sebelumnya yang sama panjang.
- Kartu **Pengeluaran | Pemasukan** (Δ vs periode sebelumnya), lalu **Riwayat** (dikelompokkan per hari saat urut Tanggal; urut Tanggal/Nominal/Nama), lalu **Rekap** bulan lalu di paling bawah.
- Pengguna tanpa dompet: kartu "Buat dompet pertama".
- **Kinerja:** server hanya mengambil data periode (+ sebelumnya) dan total harian setahun; search, filter, urut, total dihitung di klien dan disinkron ke URL lewat `history.replaceState`. Ganti periode = navigasi dalam transition.

## Deep dive kategori → `/analitik/kategori/[id]`
- Mengikuti periode Analitik (tab yang sama). Ringkasan total, porsi, Δ vs periode sebelumnya, jumlah + rata-rata, transaksi terbesar.
- Grafik per **Hari / Minggu / Bulan**; pengelompokan **Harian · Mingguan · Bulanan · Semua** (default menyesuaikan panjang periode); filter cari + dompet; urut Tanggal/Nominal/Nama. Semua instan di klien.

## Dompet → `/dompet`
- Khusus **kelola dompet** (tambah, ubah, tampilan, arsip, pulihkan). Mencari transaksi dilakukan di Analitik: kartu depan punya tombol **Lihat transaksi** → `/analitik?dompet=<id>`.
- Atas: **Saldo total** (dompet aktif di Saving dan Other; **Loan tidak ikut**) + tombol Tambah.
- Tiga sub-menu **Saving** (debit, e-wallet, tunai) · **Loan** (kartu kredit, Pay Later) · **Other** (investasi, lainnya), tab di `?tab=`. Kartu Loan menampilkan **Limit** + "Terpakai · Tersedia"; tab Loan punya **Total terpakai**. Lihat [[dompet-saving-loan-other]].
- **Satu stack per jenis**, berjajar ke kanan (hanya jenis yang ada di tab), tiap kolom dengan jumlah & subtotal; bergulir horizontal (snap) bila tidak muat. Di dalam stack: kartu depan utuh (ubah, arsip, lihat transaksi), sisanya tertumpuk; klik → maju ke depan (layout spring, state lokal per stack).
- **Tampilan kartu** per dompet di dialog Ubah/Tambah: 10 warna + 5 motif dengan preview langsung (`components/wallets/style.ts`).
- **Diarsipkan** di bawah dengan Pulihkan. Lihat [[wallet-archive-not-delete]].

## Auth → `/masuk`, `/daftar`, `/lupa-password`, `/reset-password`
- Ikon app + nama, kartu form tunggal.

## Budget → tab di Rencana (`/rencana?tab=budget`), `/budget/[pos]`
- Kartu periode: sisa untuk belanja, gaji, terpakai, aman per hari, hari tersisa; pemilih periode (`?periode=YYYY-MM`); Ubah gaji / Hapus gaji.
- Daftar pos (`PosRow`): bar hijau/oranye ≥80%/merah >100%; pos Tabungan dibaca sebagai progres. Baris "Belum masuk pos" → Pengaturan.
- Ketuk pos → `/budget/[pos]`: "Dipakai untuk" per kategori + semua transaksinya.
- Catat gaji (`SalaryForm`): bulan, dompet, jumlah, tanggal, alokasi per pos (bisa disunting, total harus = gaji).

## Rencana → `/rencana?tab=budget|goals|tagihan`
- Tiga tab: **Budget** (bawaan, `BudgetView`) · Goals · Tagihan. `/budget` dialihkan ke `?tab=budget`.
- **Goals**: kartu dengan cincin progres, status Sesuai rencana/Tertinggal/Tercapai, Setor/Tarik (transfer ber-`goal_id`).
- **Tagihan**: Terlambat · 7 hari ke depan · Nanti; Bayar (dialog), Lewati, Arsipkan.

## Notifikasi (lonceng di header)
Dropdown kaca (desktop) / sheet (mobile). Item diturunkan dari data (`lib/notifications.ts`): tagihan terlambat/mendatang (Bayar), gaji belum dicatat, pos ≥80%/lebih, setoran goal (Setor), goal tertinggal/tercapai. Lihat [[notifications-derived]].

## Pengaturan → `/pengaturan` (item bawah sidebar & menu akun)
Profil (avatar emoji + warna, nama), Akun (ganti password, cek password lama), Tampilan (tema Sistem/Terang/Gelap via cookie `theme`), Budget (tanggal gajian, persen & kategori per pos, kembalikan ke default), Pintasan iPhone, Keluar.

## Belum dibangun
Tanya AI (Fase 3), ekspor, bahasa Inggris. Lihat [[no-bank-sync-no-ai-yet]].
