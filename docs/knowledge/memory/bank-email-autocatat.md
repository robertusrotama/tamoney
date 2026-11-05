---
title: bank-email-autocatat
tags: [tamoney, memory]
type: decision
updated: 2026-11-04
---

Transaksi dari email bank/e-wallet dicatat otomatis: Shortcuts Automation "Email masuk dari pengirim X" → `POST /api/pintasan/email` `{pengirim, subjek, isi}` (Bearer token yang sama dengan Pintasan) → parser per bank (`lib/bank-email/`) → RPC `pintasan_email_ingest`.

**Why:** iOS (sampai 26) tidak mengizinkan app/web membaca notifikasi push app lain, jadi jalurnya email + Shortcuts (2026-11-04). Sejak iOS 27 ada trigger Notification: lihat [[notif-push-autocatat]]. Bank yang hanya kirim push tidak bisa otomatis. Parser deterministik di server dipilih agar tidak ada biaya LLM dan data bank tidak keluar ke pihak ketiga.

**How to apply:** Auto-simpan hanya bila merchant sudah punya `merchant_rules`, dompet cocok dengan nama bank (aktif), dan bukan "mungkin transfer"; selain itu masuk `bank_inbox` (halaman `/pintasan/inbox`, "Perlu ditinjau"). Menyimpan dari inbox (`bank_inbox_save`) mengajari `merchant_rules`. Dedup lewat `email_hash` per pengguna. Transfer antar-rekening tidak ditebak ([[transfer-not-income-expense]]). Parser baru ditulis dari email asli (fixture di `lib/bank-email/fixtures/`), didaftarkan di `PARSERS`. Teks mentah dikosongkan 90 hari setelah ditinjau. Lihat [[pintasan-iphone]], [[database]].
