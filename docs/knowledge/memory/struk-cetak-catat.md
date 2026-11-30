---
title: Konfirmasi Catat jadi struk tercetak (bawah → atas)
tags: [catat, motion, desain]
type: decision
updated: 2026-11-30
---

Konfirmasi sukses **Catat Transaksi** (`components/transactions/SavedScreen.tsx`) dirancang ulang menjadi **kartu struk/receipt** yang mengikuti tema terang/gelap (`bg-card` di atas panggung `bg-surface`), dengan header logo TaMoney + nomor struk & stempel WIB, perforasi lekukan tiket kiri-kanan + garis putus-putus, rincian transaksi (termasuk Dari → Ke untuk transfer), kotak ringkasan Total (`bg-inset`), dan barcode SVG deterministik (`lib/receipt-code.ts`).

Saat pengguna menekan **Simpan** (PC) atau menggeser **SlideToSave** (HP — knob meluncur halus sampai ujung dulu sebelum submit, tanpa spinner dan tanpa layout jump), `CatatFlow` langsung memulai animasi kertas struk keluar dari celah bawah ke atas (`motion/react`) tanpa header judul/`×`. Selama kertas masih keluar, seluruh isi tampil sebagai skeleton; begitu kertas mendarat di atas dan server sukses, skeleton memudar menjadi teks tebal bertahap ala Polaroid (atau menariknya kembali ke form jika gagal, tanpa kehilangan isian form).

Di **PC**, tampilan cetak & struk tidak lagi full-screen (`fixed inset-0`), melainkan di-portal ke kontainer `[data-catat-stage]` terdekat:
- Halaman Riwayat: di dalam panel kiri `CatatFlip` (`FlipPanel`), dan tombol `CatatButton` di bawahnya berubah **Simpan** → **Mencetak struk…** → **Tutup** + **Tambah lagi**.
- Halaman lain (desktop) & HP: di dalam panel `Dialog` Catat, dengan tombol **Tutup** + **Tambah lagi** di footer struk.

**Why:** user ingin konfirmasi sukses Catat terasa seperti struk belanja yang sedang dicetak keluar dari bawah ke atas, menggantikan loading muter, dan di PC cukup tampil di panel kiri Catat tanpa menutup seluruh layar.

**How to apply:** host baru yang menampung `CatatFlow` cukup memberi atribut `data-catat-stage` pada kontainer berposisi (`relative`/`absolute` + `overflow-hidden`). Lihat juga [[loading-lottie]] dan [[design-system]].
