# Dompet: Saving · Loan · Other

Tanggal: 2026-11-04 · Status: menunggu review

## Tujuan
Halaman Dompet dibagi tiga sub-menu (**Saving**, **Loan**, **Other**). Kartu kredit dan **Pay Later** (tipe baru) menampilkan **Limit**, bukan saldo, dan uangnya tidak ikut **Saldo total**.

## Keputusan pengguna
- Sub-menu: **Saving** = kartu debit, tunai, e-wallet · **Loan** = kartu kredit dan Pay Later · **Other** = investasi.
- Di kartu kredit dan Pay Later, "Saldo" diganti **Limit**; uangnya **tidak masuk Saldo total**.
- Kartu menampilkan **Limit + baris kecil "Terpakai · Tersedia"** (dihitung dari transaksi kartu itu).
- Header kelompok Loan menampilkan **Total terpakai (utang)**.

## Asumsi yang kutambahkan (mohon dikoreksi)
- **Saldo total** = jumlah saldo dompet aktif di Saving dan Other (investasi ikut).
- Tipe `bank` tetap bernama `bank` di database dan berlabel **Debit** di UI (tidak ada tipe baru untuk kartu debit).
- Dompet tipe `other` ("Lainnya") ditaruh di tab Other bersama investasi.
- Tab bawaan **Saving**; tab dibaca dari `?tab=` (pola yang sama dengan Rencana).
- Kartu kredit lama yang limitnya belum diisi menampilkan "Limit belum diisi" dan tidak punya baris Tersedia; limit diisi lewat Ubah.

## Data (satu migrasi aditif ke database bersama)
- Dua berkas migrasi: (1) `alter type public.wallet_type add value if not exists 'paylater' after 'credit'` terpisah (nilai enum baru tidak boleh dipakai dalam transaksi yang sama); (2) `alter table public.wallets add column credit_limit bigint check (credit_limit is null or (credit_limit >= 0 and credit_limit <= 1000000000000))`.
- Tidak ada perubahan view `wallet_balances`: saldo tetap dihitung dari transaksi.
- Untuk dompet Loan: **Terpakai** = `max(0, −saldo)`; **Tersedia** = `max(0, limit − terpakai)`; bila `credit_limit` kosong, Tersedia tidak ditampilkan.

## Aturan (`lib/wallet-groups.ts`, dites)
- `walletGroup(type)`: `bank | cash | ewallet` → `"saving"`; `credit | paylater` → `"loan"`; `investment | other` → `"other"`.
- `totalBalance(wallets)`: jumlah saldo dompet yang bukan Loan.
- `loanUsage(balance, limit)`: `{ used, available | null }` sesuai rumus di atas.
- `lib/types.ts`: `WalletType` + `"paylater"`, `WALLET_TYPE_LABEL` (`bank` → "Debit", `paylater` → "Pay Later"), `Wallet.credit_limit: number | null`; `lib/queries.ts` ikut memilih `credit_limit` (angka).
- `lib/validation.ts`: `walletSchema.type` menerima `paylater`; field `credit_limit` (rupiah ≥ 0, kosong = null) hanya dipakai bila tipe Loan.

## Halaman Dompet
- Angka besar **Saldo total** memakai `totalBalance` (Saving + Other); teks "dari N dompet aktif" menghitung dompet yang ikut total.
- Tiga sub-menu **Saving | Loan | Other** (segmen kaca; tab diturunkan dari `?tab=` lewat `useSearchParams` dan ditulis dengan `history.replaceState`, seperti `PlanTabs`). Tiap tab menampilkan kantong per tipe milik kelompoknya (`WalletStacks` menerima daftar dompet yang sudah difilter).
- Tab Loan menampilkan ringkasan **Total terpakai** (jumlah `used` semua dompet Loan aktif) di atas kantong. Kantong tipe Loan menampilkan jumlah terpakai, bukan jumlah saldo.
- Daftar **Diarsipkan** tetap di bawah; untuk dompet Loan tertulis "Terakhir terpakai" bukan "Saldo terakhir".
- Urutan tipe di kantong: Saving → debit (`bank`), e-wallet, tunai; Loan → kartu kredit, Pay Later; Other → investasi, lainnya. `Pay Later` mendapat ikon dan warna bawaan sendiri di `components/wallets/style.ts`.

## Kartu dan form
- `WalletFace`: untuk dompet Loan, label kanan atas **Limit** dengan nilai `credit_limit` ("Belum diisi" bila kosong), dan satu baris kecil **Terpakai Rp X · Tersedia Rp Y** di bawah nama; dompet lain tidak berubah.
- Modal kartu (`WalletCard.tsx`): kartu dan baris Limit/Terpakai/Tersedia seperti di atas; "Riwayat saldo" tetap ada untuk semua tipe.
- `WalletForm`: untuk tipe Loan, kolom "Saldo saat ini" diganti dua kolom **Limit** dan **Terpakai saat ini** (angka positif). `saveWallet` menyimpan saldo dompet Loan sebagai `−terpakai` (membuat dompet: `initial_balance = −terpakai`; mengubah: RPC `set_wallet_balance` dengan `−terpakai`) dan `credit_limit` pada baris dompet. Mengubah tipe dari/ke Loan menukar kolom yang ditampilkan; dompet Loan dengan saldo positif (kelebihan bayar) tampil Terpakai 0, dan menyimpan form menyetel saldo menjadi 0 (tercatat di riwayat).
- Data kartu terenkripsi (nomor, kedaluwarsa) berlaku untuk `bank` dan `credit` seperti sekarang; `paylater` tidak punya data kartu.

## Pengujian
- Vitest untuk `lib/wallet-groups.ts`: pengelompokan semua tipe, `totalBalance` mengabaikan Loan, `loanUsage` (terpakai, tersedia, limit kosong, saldo positif, melebihi limit).
- Vitest untuk skema: `paylater` diterima, `credit_limit` kosong → null, negatif ditolak.
- Migrasi diuji di Supabase dalam transaksi yang di-rollback sebelum diterapkan: kolom ada, check menolak limit negatif, `paylater` bisa dipakai di dompet baru, dompet lama tak berubah.
- `npm test` dan `npm run build` hijau; tampilan halaman Dompet diperiksa pengguna (tanpa login tidak bisa kulihat).

## Di luar cakupan
Alias Pintasan untuk Pay Later, riwayat "koreksi saldo" khusus Loan, perubahan di Budget, Rekap, atau Analitik (tidak memakai saldo dompet), dan jatuh tempo atau tagihan kartu kredit.

## Risiko
- Migrasi menyentuh database bersama; aditif, tetapi tetap butuh izin pengguna sebelum diterapkan.
- Sebagian pengguna punya saldo kartu kredit lama yang positif atau berupa catatan lain; tampilan Terpakai dihitung dari saldo itu dan bisa tampak janggal sampai limit dan terpakai dikoreksi lewat Ubah.
- Pekerjaan kaca (quick-liquid) berjalan di sesi lain dan menyentuh `WalletCard.tsx` pada Tahap 2 (kantong dompet); perubahan Dompet ini lebih dulu agar Tahap 2 memakai markup terbaru.
