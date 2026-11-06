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
- [[liquid-glass-quick-liquid]]
- [[audit-antislop-ui]] — audit design system vs skill antislop-ui (2026-11-05), daftar kerja P1–P3
- [[performance-region]]
- [[budget-payday-pos]]
- [[goals-via-transfers]]
- [[notifications-derived]]
- [[tagih-nominal-opsional]] — nominal "Tagih ke teman" boleh kosong (owed_amount = 0)
- [[username-login]] — username opsional di Pengaturan, bisa dipakai untuk masuk (RPC `login_email`)
- [[redesign-kartu-bertumpuk]] — redesain Riwayat + Dompet dari Figma (2026-11-06): kanvas abu, kartu bertumpuk, kontainer setinggi layar

## Riwayat desain
- Spec: `docs/superpowers/specs/2026-10-29-tamoney-fase1-2-design.md`
- Plan: `docs/superpowers/plans/2026-10-29-tamoney-fase1-2.md`
- Spec budget/tagihan/goals: `docs/superpowers/specs/2026-10-29-budget-tagihan-goals-design.md`
- Plan budget/tagihan/goals: `docs/superpowers/plans/2026-10-29-budget-tagihan-goals.md`
