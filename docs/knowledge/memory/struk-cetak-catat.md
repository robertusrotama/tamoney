---
title: Konfirmasi Catat jadi struk tercetak (bawah → atas)
tags: [catat, motion, desain]
type: decision
updated: 2026-11-30
---

Konfirmasi sukses **Catat Transaksi** (`components/transactions/SavedScreen.tsx`) dirancang ulang menjadi **kartu struk/receipt** yang mengikuti tema terang/gelap (`bg-card` dengan lekukan perforasi transparan), header logo TaMoney + nomor struk & stempel WIB, rincian transaksi (termasuk Dari → Ke untuk transfer), kotak ringkasan Total (`bg-inset`), dan barcode SVG deterministik (`lib/receipt-code.ts`).

Saat pengguna menekan **Simpan** (PC) atau menggeser **SlideToSave** (HP — knob meluncur halus sampai ujung dulu sebelum submit, tanpa spinner dan tanpa layout jump), form Catat lebih dulu memudar keluar (`0.18s`), baru panggung struk muncul dan kertas meluncur naik kontinu (`motion/react` spring `bounce: 0`). Selama masih menyimpan, seluruh isi tampil sebagai skeleton; begitu mendarat dan server sukses, skeleton memudar menjadi teks tebal bertahap ala Polaroid (atau kembali ke form jika gagal tanpa kehilangan isian).

Latar belakang & aksi penutup per layar:
- **PC (halaman Riwayat `CatatFlip` & halaman lain `Dialog`):** latar belakang transparan (`FlipPanel` / `Dialog` memudarkan krom panelnya), dan hanya ada **satu tombol sekunder `Tutup`** di bagian bawah (`CatatButton` berubah **Simpan** → **Mencetak struk…** → **Tutup**).
- **HP (`Dialog fullMobile`):** latar belakang memakai gradien bertema (`.receipt-stage` di `app/globals.css`), tanpa tombol aksi — hanya teks petunjuk **Geser ke bawah untuk tutup**, dan kartu struknya bisa diseret/dibuang ke bawah (`drag` dengan kemiringan & lemparan keluar layar) untuk menutup.

**Riwayat / Daftar transaksi (`TxCard` + `components/transactions/TxReceipt.tsx`):** mengetuk baris `TxCard` (di Riwayat, Dompet, dan Rencana) tidak lagi menggeser kotak edit/hapus ke samping, melainkan memunculkan struk transaksi dari bawah (`ReceiptCard` + `DraggableReceipt`) dengan tombol **Ubah** dan **Hapus** di bawahnya (atau pesan `Dikelola lewat Beli/Jual` untuk transaksi saham). Kartu struk bisa di-swipe/seret ke bawah untuk menutup.

**Why:** user ingin konfirmasi sukses Catat terasa seperti struk belanja yang sedang dicetak keluar dari bawah ke atas, menggantikan loading muter, dan di PC cukup tampil di panel kiri Catat tanpa menutup seluruh layar.

**How to apply:** host baru yang menampung `CatatFlow` cukup memberi atribut `data-catat-stage` pada kontainer berposisi (`relative`/`absolute` + `overflow-hidden`). Lihat juga [[loading-lottie]] dan [[design-system]].
