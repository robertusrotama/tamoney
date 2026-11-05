---
title: notif-push-autocatat
tags: [tamoney, memory]
type: decision
updated: 2026-11-05
---

Notifikasi push myBCA/BRImo/GoPay/Shopee/LinkAja dicatat lewat Shortcuts **Automation tipe Notification (iOS 27)** → Use Model on-device (Apple Foundation Model) mengubah teks jadi JSON → `POST /api/pintasan/notif` (Bearer token yang sama dengan Pintasan). Body: `{aplikasi, judul, isi, diterima, ada_transaksi, tipe, jumlah, merchant, dompet, mungkin_transfer}`; `ada_transaksi:false` (OTP/promo) dibalas 200 dan diabaikan.

**Why:** Sampai iOS 26 tidak ada trigger notifikasi, makanya jalur email ([[bank-email-autocatat]]). iOS 27 menambah trigger Notification; user mau push, bukan email (2026-11-05). Parsing di HP (model on-device) agar teks bank tidak keluar dan server tidak butuh parser per aplikasi.

**How to apply:** Route memakai RPC `pintasan_email_ingest` yang sama (tanpa migrasi baru): merchant dengan `merchant_rules` + dompet cocok → langsung tercatat; selain itu masuk `bank_inbox` "pending". `tipe: transfer` → `kind` expense + `maybe_transfer` (arah ditentukan user saat review). Hash dedup = app + judul + isi + menit terima. Item pending tampil di **paling atas Analitik** (`components/pintasan/ApprovalCard.tsx`, "Menunggu persetujuan · n"; kosong → tak tampil) memakai `InboxList` yang sama dengan `/pintasan/inbox`. Kode di `lib/bank-email/notif.ts`. Nama variabel isi notifikasi di editor Shortcuts iOS 27 belum terverifikasi; filter judul/isi trigger sempat rusak di beta awal. Belum dicoba dengan notifikasi asli di iPhone.
