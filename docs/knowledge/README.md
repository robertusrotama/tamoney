---
title: TaMoney Knowledge
tags: [tamoney, moc]
updated: 2026-11-06
---

# TaMoney Knowledge

Vault Obsidian untuk TaMoney — web app pencatatan keuangan pribadi. Buka folder `docs/knowledge/` sebagai vault di Obsidian. **Baca catatan ini dulu** sebelum mengubah kode.

## Produk
- [[prd]] — PRD Fase 1–4 dan status tiap fitur
- [[screens]] — tiap layar → route & komponen

## Desain
- [[design-system]] — token warna, tipografi, bentuk, komponen

## Teknis
- [[architecture]] — Next.js, auth, server actions, struktur folder
- [[database]] — skema Supabase, RLS, view saldo
- [[deployment]] — Supabase & Vercel

## Memory
**Mulai sesi baru dari [[session-handoff]]** — ringkasan kerja, preferensi, dan sisa pekerjaan.

Satu catatan per keputusan atau fakta proyek. Keputusan baru → catatan baru di `memory/`, tautkan di sini.

- [[scope-fase-1-2]]
- [[brand-tamoney]]
- [[apple-design-direction]]
- [[no-bank-sync-no-ai-yet]]
- [[money-bigint-rupiah]]
- [[balance-from-view]]
- [[wallet-archive-not-delete]]
- [[transfer-not-income-expense]]
- [[timezone-wib]]
- [[mobile-fab-bottom-nav]]
- [[ponytail-coding-style]]
- [[pintasan-iphone]]
- [[bank-email-autocatat]]
- [[wallet-bank-logo]]
- [[notif-push-autocatat]]
- [[nav-tiga-menu]]
- [[dompet-saving-loan-other]]
- [[wallet-sort-order]]
- [[liquid-glass-quick-liquid]]
- [[audit-antislop-ui]] — audit design system vs skill antislop-ui (2026-11-05), daftar kerja P1–P3
- [[performance-region]]
- [[budget-payday-pos]]
- [[goals-via-transfers]]
- [[notifications-derived]]
- [[tagih-nominal-opsional]] — nominal "Tagih ke teman" boleh kosong (owed_amount = 0)
- [[username-login]] — username opsional di Pengaturan, bisa dipakai untuk masuk (RPC `login_email`)
- [[redesign-kartu-bertumpuk]] — redesain Riwayat + Dompet dari Figma (2026-11-06): kanvas abu, kartu bertumpuk, kontainer setinggi layar
- [[pengaturan-dua-kolom]] — Pengaturan jadi daftar kategori kiri + detail kanan seperti Settings iPad/Mac (2026-11-09)
- [[kategori-subkategori]] — Pengaturan → Kategori: kategori + subkategori (chip Catatan) bisa diatur sendiri (2026-11-10)
- [[loading-lottie]] — Lottie celengan: koin keluar untuk loading, menari untuk sukses Catat (2026-11-09)
- [[detail-tagihan]] — kolom kanan Rencana → Tagihan: detail + riwayat pembayaran (2026-11-09)
- [[tagihan-auto-debet]] — checklist Auto debet di tagihan; RPC `process_auto_debits` mencatat pengeluaran saat jatuh tempo (2026-11-09)
- [[lampiran-dan-validasi-catat]] — lampiran struk di Catat (bucket `tx-attachments`) + field wajib merah saat Simpan (2026-11-09)
- [[dompet-investasi]] — menu Investasi: dompet pasif (RDN) + aktif (saham), beli/jual lewat transfer, harga Yahoo ±15 mnt (2026-11-09)
- [[kartu-holo-dan-motif-figma]] — kartu Dompet gaya HoloCard (miring, kilau, putar, balik) + 6 motif artwork dari Figma (2026-11-07)
- [[goals-kartu-foto-unsplash]] — Rencana → Goals: hapus Total terkumpul, kartu foto penuh + hero detail blur progresif dengan foto asli Unsplash (2026-11-30)
- [[struk-cetak-catat]] — konfirmasi sukses Catat jadi struk tercetak keluar dari bawah ke atas (ikut tema, inline di panel kiri PC) (2026-11-30)
- [[tipografi-editorial-wealth]] — sistem tipografi Modern Precision: Manrope (`--font-display`) + Geist (`--font-sans`) + Geist Mono (`--font-mono`) dan `tabular-nums` (2026-11-30)
- [[redesign-navigasi-rail]] — redesain shell desktop: rail ikon kiri, pil sub-menu tengah atas, bel + profil kanan atas, kartu saldo bersih, dan kanvas mesh gradient (2026-11-30)
- [[analitik-dashboard]] — sub-menu Riwayat (default) & Dashboard 4 kartu tenang di `/` memakai data ter-cache tanpa query DB baru (2026-11-30)
- [[budget-gauge-overview]] — kolom kiri Rencana → Budget jadi spidometer 180° tersegmen dengan tooltip pie chart + kartu meteran 36-segmen (chip ringkas di HP) (2026-11-30)
- [[dompet-hp-stack-gsap]] — tampilan Dompet HP jadi tumpukan kartu vertikal GSAP + sheet riwayat transaksi yang bisa diseret ke full history (2026-12-06)

## Riwayat desain
- Spec: `docs/superpowers/specs/2026-10-29-tamoney-fase1-2-design.md`
- Plan: `docs/superpowers/plans/2026-10-29-tamoney-fase1-2.md`
- Spec budget/tagihan/goals: `docs/superpowers/specs/2026-10-29-budget-tagihan-goals-design.md`
- Plan budget/tagihan/goals: `docs/superpowers/plans/2026-10-29-budget-tagihan-goals.md`
