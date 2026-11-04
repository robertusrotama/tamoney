# Auto-catat transaksi dari email bank

Tanggal: 2026-11-04 · Status: menunggu review

## Tujuan
Transaksi dari BCA, Mandiri/BRI/BNI, dan e-wallet tercatat otomatis di TaMoney tanpa input manual.

## Batasan platform
iOS tidak mengizinkan app atau web app membaca notifikasi push app lain. Jalur yang dipakai: **Shortcuts Automation "Email masuk dari pengirim X"** di iPhone, yang meneruskan email ke TaMoney. Hanya bank/e-wallet yang mengirim email transaksi yang didukung. Hanya-push-app tidak bisa otomatis.

## Fondasi yang sudah ada
Fitur "Pintasan": tabel `api_tokens` (token di-hash sha256), `app/api/pintasan/route.ts` (Bearer `tm_…`, balasan teks biasa untuk notifikasi iPhone), RPC `pintasan_add` (`SECURITY DEFINER`, grant ke `anon`, dicek lewat token). Fitur ini mengikuti pola yang sama.

## Alur
```
Email bank → Shortcuts → POST /api/pintasan/email {pengirim, subjek, isi}
  → parser per bank → ParsedTx | null
  → RPC pintasan_email_ingest
       ├ email_hash sudah ada                    → abaikan (200 "sudah dicatat")
       ├ merchant dikenal + dompet jelas + yakin → insert ke transactions (201)
       └ selain itu                              → insert ke bank_inbox, pending (202)
```

## Data (migrasi baru)
**`bank_inbox`**: `id`, `user_id` (default `auth.uid()`, FK ke `auth.users` on delete cascade), `email_hash` (sha256 isi; unik per `user_id`), `sender`, `raw_text`, hasil parse (`kind`, `amount`, `merchant`, `occurred_at`, `wallet_hint`, `maybe_transfer boolean`), `status` (`pending|saved|dismissed`), `reviewed_at`, `created_at`. RLS per pemilik (pola `api_tokens`). Index di `user_id` dan FK.

**`merchant_rules`**: `user_id`, `merchant` (ternormalisasi), `category_id`, `wallet_id`; unik `(user_id, merchant)`. FK memakai pola owner-scoped seperti migrasi `owner_scoped_fks`. Ditulis saat item inbox disimpan.

**Retensi:** `raw_text` dikosongkan 90 hari setelah `reviewed_at` oleh `pintasan_email_ingest` (pembersihan malas tiap panggilan, tanpa job terjadwal baru).

## Parser (`lib/bank-email/`)
- Kontrak: `parse({ sender, subject, body }) → { kind, amount, merchant, occurredAt, confidence } | null`.
- Satu file per bank (`bca.ts`, `mandiri.ts`, `bri.ts`, `bni.ts`, `gopay.ts`, …). `index.ts` memilih parser dari domain pengirim.
- Nominal lewat `parseRupiah` (`lib/money.ts`), rupiah utuh. Waktu email dikonversi ke `Asia/Jakarta`. Tidak ada waktu di email → pakai waktu terima.
- Merchant dinormalisasi: huruf kecil, spasi ganda dibuang, awalan seperti "QRIS"/"TRF" dibuang.
- Template ditulis **dari email asli** (fixture tersensor). Tidak ada tebakan format.
- Parser ragu pada nominal atau jenis → kembalikan `null` (tidak pernah menebak).

## Aturan keputusan
- Keluar = pengeluaran, masuk = pemasukan. Transfer antar-rekening sendiri tidak ditebak: masuk inbox dengan `maybe_transfer = true` (transfer bukan pemasukan/pengeluaran).
- Dompet dipetakan dari bank pengirim ke nama dompet aktif (dompet diarsipkan tidak dipakai). Tidak cocok → inbox.
- Auto-simpan hanya jika: parser yakin, `merchant_rules` ada, dompet jelas. Selain itu inbox.
- Dedup: `email_hash` unik per pengguna, sehingga automation yang terpicu ganda tidak mencatat dua kali.

## Endpoint
`app/api/pintasan/email/route.ts`: Bearer token, body maks 20 KB, balasan teks biasa:
- 201 `✓ Pengeluaran Rp25.000 · Makan & Minum · BCA`
- 202 `Masuk kotak masuk: perlu ditinjau` (juga untuk parse gagal; isi mentah tetap disimpan)
- 200 `Sudah dicatat` (duplikat)
- 401 token tidak valid/dicabut · 422 body tidak lengkap · 500 gagal simpan

RPC `pintasan_email_ingest`: `SECURITY DEFINER`, `search_path = ''`, grant hanya ke `anon`, semua baris dibatasi ke pemilik token (pola `pintasan_add`). Advisor 0028 diterima dengan komentar yang sama.

## UI (Bahasa Indonesia, `motion/react`, token `design-system.md`)
- **Perlu ditinjau**: daftar item pending dengan nominal, merchant, tanggal. Kategori dan dompet terisi tebakan terbaik. Aksi: **Simpan** (membuat transaksi dan menulis `merchant_rules`), **Abaikan**, **Jadikan transfer** (untuk `maybe_transfer`). Badge jumlah pending di titik masuk (Pengaturan/Dashboard).
- Halaman Pintasan ditambah panduan setup: salin token, langkah Shortcuts Automation "Email masuk dari…", daftar pengirim per bank.

## Pengujian
Vitest, seperti `pintasan.test.ts`:
- Per bank: fixture email asli tersensor → nominal, jenis, merchant, waktu.
- Kasus: nominal ambigu → `null`, pengirim tak dikenal, normalisasi merchant, ganda → satu baris.
- RPC: dedup, aturan auto-simpan vs inbox, isolasi antar pengguna, token dicabut.

## Di luar cakupan
Deteksi otomatis transfer antar-rekening, pembacaan SMS, parse berbasis LLM. Semuanya bisa ditambah tanpa mengubah kontrak parser.

## Prasyarat
Contoh email asli 1–2 per bank/e-wallet (nominal dan nomor rekening boleh disensor) harus tersedia sebelum parser tiap bank ditulis. Infrastruktur (tabel, RPC, endpoint, UI inbox) bisa dibangun lebih dulu dengan satu parser awal.
