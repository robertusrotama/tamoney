---
title: Tipografi Modern Precision (Manrope + Geist + Geist Mono)
tags: [tamoney, desain, tipografi]
type: decision
updated: 2026-11-30
---

Sistem tipografi global TaMoney menggunakan kombinasi tiga Google Fonts (`next/font/google` di `app/layout.tsx`):

- **Heading & Saldo Hero (`--font-display`):** `Manrope` (variabel, bobot 700 pada `.font-display` dan `.large-title`).
- **UI & Body (`--font-sans`):** `Geist` (variabel).
- **Angka Detail / Kartu / Tabel (`--font-mono`):** `Geist_Mono` (variabel).

Di `app/globals.css`, `@theme inline` memetakan `--font-display`, `--font-sans`, dan `--font-mono`, dan `@utility font-display` menetapkan `font-family: var(--font-display), sans-serif`, `font-weight: 700`, `letter-spacing: -0.025em`, dan `text-wrap: balance`.

**Why:** Memberi karakter tajam, presisi, dan modern (gaya Mercury / Linear / Revolut). Manrope memiliki proporsi angka yang padat dan rapi sehingga nominal jutaan tidak memakan banyak lebar layar HP.

**How to apply:**
- Gunakan `font-display` untuk wordmark TaMoney, judul utama (`h1`), judul section utama, dan nominal saldo hero.
- Pertahankan `font-sans` (`Geist`) untuk seluruh label, tombol, input form, navigasi, paragraf, dan daftar transaksi.
- Gunakan `font-mono` (`Geist Mono`) + `tabular-nums` untuk nomor kartu, kode/serial struk, dan detail angka teknis; seluruh nominal Rupiah, persentase, dan tanggal memakai `tabular-nums`. Lihat juga [[design-system]].
