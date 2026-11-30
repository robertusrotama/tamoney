---
title: Loading dan sukses pakai Lottie
tags: [loading, motion, desain]
type: decision
updated: 2026-11-09
---

Dua animasi Lottie celengan babi, dipilih lewat `PiggyLoader` (`components/lottie/PiggyLoader.tsx`, paket `lottie-react` varian `LottieLight`):
- **Loading** → `piggy-coins.json` ("Coins Out", koin keluar). Layar pertama (`LoadingScreen` / `Warmup`, "Menyiapkan TaMoney…"): animasi besar, judul, baris lucu, semua di tengah (`LoadingLines` prop `hero`). Loading scan struk di `CatatFlow`: celengan kecil di samping judul.
- **Berhasil** → `piggy-dancing.json` ("Dancing", `animation="dancing"`) — dulu dipakai di `SavedScreen`, kini layar sukses Catat diganti struk tercetak (lihat [[struk-cetak-catat]]).
Spinner kecil di tombol Pengaturan → Kategori (`progress_activity`) tidak diganti.

**Why:** user ingin ganti lingkaran warna-warni dengan animasi Lottie; yang pertama untuk loading, yang menari untuk berhasil.

**How to apply:** pemutar + JSON dimuat setelah paint pertama (`dynamic`, ssr off), jadi ada ±1 dtk kotak kosong sebelum animasi muncul; ukuran kotak tetap supaya tata letak tidak bergeser. Reduce Motion: animasi tidak diputar. Animasi baru = file JSON baru tanpa ekspresi (supaya `LottieLight` cukup).
