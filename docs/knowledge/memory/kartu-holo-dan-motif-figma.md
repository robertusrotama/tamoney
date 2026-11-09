---
title: Kartu holo dan motif dari Figma
tags: [dompet, desain, motion]
type: decision
updated: 2026-11-07
---

Kartu besar di Dompet ([[redesign-kartu-bertumpuk]]) memakai interaksi gaya HoloCard: miring mengikuti kursor (atau kemiringan HP di Android), kilau dan lapisan hologram tipis, drag ke samping untuk memutar, ketuk/Enter untuk membalik (sumbu Y). Nomor kartu "diacak" masuk saat detailnya muncul. Semua lewat `motion/react` (`components/wallets/FlipCard.tsx`, `Scramble.tsx`).

Enam artwork dari Figma (frame **CD - Cards Design**) jadi motif tambahan: `violet, magenta, emerald, sky, fluid, lagoon` → `public/cards/<key>.svg`, `CARD_ART` di `components/wallets/style.ts`. Motif artwork mengabaikan warna kartu. Cek kolom `wallets.pattern` diperluas (migration `20261107000000_wallet_card_art`).

**Status (2026-11-09):** kode + tes + build hijau; migration `wallet_card_art` sudah ada di DB bersama (dicek: `wallets_pattern_check` memuat 6 motif baru). Tampilan belum diperiksa di layar.

**Why:** pengguna ingin kartu terasa fisik seperti HoloCard dan memakai desain kartu baru dari Figma, tanpa membuang warna/motif lama.

**How to apply:** motif baru = tambah key di `CARD_ART`, file SVG di `public/cards/`, enum di `lib/validation.ts`, dan migration untuk cek `pattern`. iOS butuh izin untuk gyro, jadi di iPhone kartu tidak ikut miring.
