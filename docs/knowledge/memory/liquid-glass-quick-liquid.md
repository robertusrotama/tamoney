---
title: liquid-glass-quick-liquid
tags: [tamoney, memory]
type: decision
updated: 2026-11-04
---

Permukaan kaca (`.glass`) mendapat refraksi latar asli dari paket `quick-liquid` lewat komponen `GlassLens` (`components/ui/GlassLens.tsx`), **hanya di Chromium** (Chrome desktop dan Android). Safari, iPhone, PWA, Chrome iOS (WebKit), dan Firefox tetap memakai `.glass` biasa; mesin tidak diunduh di sana.

**Why:** User ingin efek liquid glass dari repo quick-liquid di semua permukaan kaca (2026-11-04), dan memilih Safari tetap seperti sekarang. Refraksinya memakai `backdrop-filter: url(#svg)` yang hanya dirender Chromium.

**How to apply:** Tambah `<GlassLens surface radius />` sebagai anak pertama host `.glass` (host perlu `relative z-0` atau `fixed`). Lensa merender lapisan `absolute -z-10` berisi satu `span`; mesin dipasang di `span` itu, bukan di host, karena mesin memaksa `position: relative` + `overflow: hidden`. Saat hidup, host diberi `glass-live` (mematikan `backdrop-filter` miliknya agar tidak bersarang). Aktif hanya bila `supportsRefraction` (`lib/glass-support.ts`: Chromium + `CSS.supports` + bukan reduced-transparency); konfigurasi per jenis permukaan di `lib/glass-config.ts`; tema dari `data-theme` lewat `useGlassAppearance`. Elemen di dalam `<p>` tidak boleh berisi `div` (pil merek adalah `<p>`), jadi lensa memakai `span`. **Tahap 1** terpasang: pil merek dan kluster header, tab bar HP, kartu auth. **Tahap 2a (modal)** terpasang: `Dialog` glass (sheet HP dan panel desktop, `surface="panel"`, `quality: low`). Host tidak boleh menggulir sendiri (lapisan lensa ikut tergulir): di panel desktop gulirnya dipindah ke elemen dalam; sheet HP yang sudut bawahnya persegi memakai `bleed={14}`. Refraksi baru penuh setelah animasi masuk selesai (opacity < 1 membuat host jadi akar latar). **Belum:** popover/HeaderPanel/Picker, kantong dompet, sidebar. Lihat [[apple-design-direction]] dan [[nav-tiga-menu]].

`Segmented` varian `pill` (tab Rencana dan sejenisnya) bukan kaca lagi: trek abu-abu muda `bg-on-surface/5` + thumb putih bershadow lembut (5 Nov 2026, atas permintaan user, mengikuti gambar referensi).
