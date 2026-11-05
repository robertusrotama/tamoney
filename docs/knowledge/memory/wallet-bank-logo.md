---
title: wallet-bank-logo
tags: [tamoney, memory, wallet]
type: decision
updated: 2026-11-05
---

Kartu dompet menampilkan logo bank dari library Figma "Bank Logo Library - Indonesia": 203 SVG di `public/logos/<key>.svg`, katalog di `lib/bank-logos.ts` (dibuat dari Figma; Mandiri Livin (New) dilewati karena 4 MB raster).

- `wallets.logo`: `null` = ikuti nama dompet (`lib/bank-logo-match.ts`, mis. "Tabungan BCA" → BCA), `"none"` = sengaja tanpa logo, selain itu key katalog.
- Tidak ada yang cocok → ikon bawaan jenis dompet.
- Pemilih di form dompet (`LogoPicker`) bisa dicari dan menimpa otomatis.

**Why:** pengguna ingin logo muncul otomatis dari nama, tetap bisa diganti, dan aman kalau belum ada logonya.
**How to apply:** logo baru = tambah SVG + baris di `ROWS` katalog. Library tidak berisi e-wallet (GoPay/OVO/Dana). Migrasi `20261105020000_wallet_logo.sql` harus diterapkan sebelum kode ini jalan (query memilih kolom `logo`). Lihat [[wallet-archive-not-delete]] untuk konteks dompet.
