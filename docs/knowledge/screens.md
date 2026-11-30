---
title: Screens
tags: [tamoney, design]
updated: 2026-11-06
---

# Screens

Semua layar memakai [[design-system]]. Shell desktop (sejak [[redesign-navigasi-rail]]): kanvas mesh gradient lembut + kontainer tengah maks 1200px, top bar (logo TaMoney kiri · pil sub-menu rute aktif tengah · bel + avatar profil kanan), rail ikon vertikal 4 menu utama di kiri (**Riwayat** · Rencana · Dompet · Investasi), dan kartu saldo bersih di atas kolom kiri. Di HP tetap tanpa top bar pada halaman berbingkai (`ProfileAccordion` dengan avatar, saldo, mata, bel, dan menu akun), tab sub-menu di dalam kartu, serta tab bar kapsul bawah + tombol `+` bulat terpisah ([[mobile-fab-bottom-nav]]). Halaman berbingkai setinggi layar di desktop (halaman tidak scroll, kartu yang scroll).

## Riwayat & Dashboard (beranda, dulu Analitik) → `/`
Menggantikan Ringkasan lama dan `/analitik` (dialihkan ke `/` dengan query terbawa). Lihat [[nav-tiga-menu]] dan [[analitik-dashboard]]. Memiliki dua sub-menu (`?tab=riwayat|dashboard`, default **Riwayat**): di desktop pada pil `SubNav` tengah atas, di HP pada tab `md:hidden` di atas konten.
- **Tab Dashboard (`?tab=dashboard`):** kolom kanan berisi 4 kartu komprehensif yang tenang (`DashboardView`): (1) **Arus Kas & Tren 6/12 Bulan** (`CashflowChart`), (2) **Kekayaan Bersih & Sebaran Aset** (Saving · Tunai · Investasi + P/L · Kredit), (3) **Pengeluaran per Kategori** (`CategoryDonut` + 4 kategori teratas), (4) **Rencana & Perlu Ditindak** (Budget + aman/hari, Tagihan terdekat + `PayBillButton`, Goals aktif + `GoalMoneyButton`, dan Tagih ke teman + `SettleOwedButton` bila ada). Kolom kiri di desktop tetap menampilkan Kartu Saldo, `ForYouCard`/`CatatFlip`, dan tombol **Catat transaksi**.
- **Tab Riwayat (`?tab=riwayat`, bawaan):**
- **Kolom kiri:** kartu nav, **kartu profil** (avatar, nama, mata, saldo total), kartu **For You** (`ForYouCard`): judul "For You" + tombol ‹ ›, halaman yang bergeser, dan pagination di bawah. Halaman: (1) label periode + kalimat "Bulan ini pengeluaranmu Rp …, turun 63% dari Oktober.", (2) tabel Pemasukan / Pengeluaran / Sisa, (3) **Kategori terbesar** 3 teratas → deep dive + "Lihat semua" → dialog Kategori — ketiganya dikemas selama muat satu halaman (diukur lalu dikemas, `lib/pack-pages.ts`, dites; bagian yang melewati batas pindah ke halaman berikutnya) — lalu **rekap periode yang dipilih di heatmap** (isi Wrapped lama, `ForYouRekap`): masuk vs keluar + ditabung/tekor, kategori paling boros, dibanding bulan sebelumnya, fakta seru; tiap rekap satu halaman, putih (tanpa judul "Rekap Oktober" — rekap satu kesatuan dengan kartu). **Animasi** (muncul pelan, batang tumbuh, angka menghitung naik) berlaku di **semua** halaman dan hanya **sekali per halaman**: kembali ke halaman yang sudah pernah tampil tidak mengulang, kecuali halaman di-refresh. **Pagination:** halaman aktif berupa pil yang terisi mengikuti timer 7 detik lalu pindah ke halaman berikutnya; setelah halaman terakhir **kembali ke awal (tak berujung)**, begitu pula panah ‹ › di kedua ujung; jeda saat pointer/fokus di kartu, mati bila Reduce Motion. Di HP kartu setinggi 440px. Periode dipilih **hanya lewat heatmap**, tombol **Catat transaksi** (menu foto/manual muncul di atasnya). Di desktop memilihnya **membalik kartu ringkasan** (flip vertikal, `CatatFlip`) menjadi form Catat yang sama seperti dialog, dengan judul + tombol tutup; tombol di bawah berubah jadi **Simpan** (mengirim form di kartu), Esc/× membalikkan lagi. Di HP Catat tetap dialog layar penuh.
- **Kolom kanan:** kartu **heatmap** 12 bulan (satu-satunya pemilih periode, juga di HP; ketuk tanggal = periode satu hari, ketuk nama bulan = bulan itu; `lib/heatmap.ts`), kartu **Riwayat** (jumlah transaksi, lalu satu baris filter: kotak cari, **Jenis** sebagai chip berteks, lalu **Kategori**, **Dompet**, dan **Urutkan** (Terbaru/Terlama/Terbesar/Terkecil/Nama A–Z/Z–A) sebagai menu ikon, daftar per hari; tekan baris → edit/hapus, lihat `TxCard`).
- Daftar scroll di dalam kartu Riwayat (desktop) dengan pagination 20/halaman; HP: "Tampilkan lebih banyak".
- Pengguna tanpa dompet: kartu "Buat dompet pertama".
- **Kinerja:** server hanya mengambil data periode (+ sebelumnya) dan total harian setahun; search, filter, urut, total dihitung di klien dan disinkron ke URL lewat `history.replaceState`. Ganti periode = navigasi dalam transition.

## Deep dive kategori → `/analitik/kategori/[id]`
- Mengikuti periode Analitik (tab yang sama). Ringkasan total, porsi, Δ vs periode sebelumnya, jumlah + rata-rata, transaksi terbesar.
- Grafik per **Hari / Minggu / Bulan**; pengelompokan **Harian · Mingguan · Bulanan · Semua** (default menyesuaikan panjang periode); filter cari + dompet; urut Tanggal/Nominal/Nama. Semua instan di klien.

## Dompet → `/dompet`
- **Kolom kiri:** kartu nav, kartu profil, kartu dengan tab pil **Saving** (debit, e-wallet) · **Credits** (kartu kredit, Pay Later; `?tab=loan`) · **Other** (tunai, lainnya) (`?tab=`, lihat [[dompet-saving-loan-other]]) dan **tumpukan kartu** tab itu (52px tiap kartu terlihat, yang terakhir utuh). Tekan kartu = memilihnya (ring biru).
- **Tambah Dompet:** tombol biru di bawah kartu daftar (seperti Catat di Riwayat). Di desktop menekannya **membalik kartu daftar** jadi form dompet (`FlipPanel`), tombolnya berubah jadi **Simpan**; Esc/× membalikkan lagi. Di HP tetap dialog (tombol + di tab bar).
- **Kolom kanan:** kartu **Dompet** dengan tombol Ubah · **Arsipkan** (dompet hanya diarsipkan, tidak dihapus — [[wallet-archive-not-delete]]), kartu terpilih ukuran penuh, lalu transaksi dompet itu (60 hari terakhir, maks 30) yang terbuka seperti di Riwayat; "Lihat semua" → `/?dompet=<id>`.
- **Flip vertikal:** tekan kartu (yang punya detail kartu) → berputar ke sisi belakang (pita magnetik, pemegang kartu, nomor, masa berlaku, logo VISA/Mastercard; tanpa tombol ubah — mengubah lewat **Ubah** di header kartu). Detail didekripsi di server hanya saat dibalik (`revealCard`). Jaringan kartu dihitung di server dari nomor terenkripsi (`getCardNetworks`); hanya "visa"/"mastercard" yang dikirim ke klien.
- **Diarsipkan:** bar "N dompet diarsipkan" → dialog dengan **Pulihkan**.
- **Tampilan kartu** per dompet di dialog Ubah/Tambah: 10 warna + 5 motif dengan preview langsung (`components/wallets/style.ts`).

## Investasi → `/investasi`
Menu sendiri sejajar Riwayat · Rencana · Dompet, berbingkai seperti Dompet dan memakai ulang `DompetView` (`scope="investasi"`) dengan tiga tab (`?tab=`): **Investasi** (dompet pasif: buying power, Bibit, emas…), **Portofolio** (dompet aktif/saham) dan **Insight** (total investasi, sebaran per dompet, untung/rugi saham, saham terbaik & terlemah; kartu di kiri membuka tab dompetnya). Kiri: tumpukan kartu dompet **Investasi Pasif** dan **Investasi Aktif**; tombol **Tambah Investasi** (form hanya menawarkan dua jenis itu; Aktif memilih **Buying power dari**). Kanan: kartu terpilih. Kartu Aktif menampilkan nilai portofolio, `Modal` dan untung/rugi (panah + Rp + %). Di bawahnya panel **Portofolio**: baris per saham (kode, lot, rata-rata → sekarang, nilai, untung/rugi hijau/merah), ketuk baris → **Beli lagi · Jual · Ubah · Hapus**; **Tambah saham** (kode, lot, harga, tanggal, "Sudah kupegang sebelumnya"); baris status harga + tombol segarkan. Lihat [[dompet-investasi]].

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

## Pengaturan → `/pengaturan?tab=akun|tampilan|bahasa|transaksi|kategori|budget|pintasan` (menu akun di kartu profil)
Berbingkai seperti Dompet, gaya Settings iPad/Mac: kiri daftar kategori di bawah kartu profil (+ tombol Keluar), kanan isi kategori terpilih (`components/settings/SettingsView.tsx`). Akun = profil, username, email/password · Tampilan = tema · Bahasa · Transaksi = dompet default · Kategori = tambah/ubah/hapus kategori + ikon, subkategori = chip Catatan (`CategorySettings`) · Budget = gajian, persen & pos (`BudgetSettings`; `/pengaturan/budget` dialihkan ke sini) · Pintasan = tautan ke Pintasan iPhone. HP: daftar dulu, ketuk kategori → hanya isinya dengan tombol kembali.

## Belum dibangun
Tanya AI (Fase 3), ekspor, bahasa Inggris. Lihat [[no-bank-sync-no-ai-yet]].
