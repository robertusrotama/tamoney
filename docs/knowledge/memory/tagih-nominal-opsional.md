---
title: Tagih ke teman — nominal opsional
tags: [fitur, tagih-teman, database]
type: decision
updated: 2026-11-05
---

"Yang ditagih" boleh dikosongkan. `transactions.owed_amount = 0` berarti "tagih, nominal belum diisi" (NULL tetap berarti tidak ada tagihan).

**Why:** kadang belum tahu berapa yang akan dibayar teman; sebelumnya kosong otomatis menjadi total belanja.

**How to apply:** nominal diisi saat "Sudah dibayar" (`settle_owed(p_amount)`) lalu ditulis balik ke `owed_amount`. Notifikasi/TxRow tidak menampilkan angka bila 0. Migrasi `20261105000000_owed_amount_optional.sql`. Lihat [[notifications-derived]], [[database]].
