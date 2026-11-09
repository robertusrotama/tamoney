# Dompet Investasi (pasif + aktif) — desain

Tanggal: 2026-11-09 · Status: diimplementasikan (lihat `docs/knowledge/memory/dompet-investasi.md`)

## Tujuan
Pemilik TaMoney punya saham di Ajaib. Ia ingin mencatat posisi sahamnya secara manual (kode, jumlah, harga beli) dan melihat untung/rugi terhadap harga pasar sekarang, tanpa API berbayar. Buying power (RDN) dikelola sebagai dompet biasa; membeli/menjual saham menggerakkan buying power itu.

Berhasil bila: (1) bisa membuat pasangan dompet pasif + aktif; (2) bisa menambah/membeli/menjual saham dan buying power ikut berubah; (3) kartu dan daftar menampilkan nilai sekarang dan untung/rugi dari harga yang tertunda ±15 menit; (4) tetap berguna saat pasar tutup atau sumber harga gagal.

## Di luar lingkup (YAGNI)
Grafik harga, dividen, fee terpisah, FIFO / untung terealisasi, saham AS, notifikasi harga, riwayat trade per saham. Fee Ajaib cukup dimasukkan ke harga beli.

## Keputusan
- **Tipe dompet.** `investment` (sudah ada) jadi **Investasi Pasif**: perilaku dompet biasa, data tidak berubah. Tambah tipe `stock` = **Investasi Aktif**. Keduanya tampil di **menu sendiri `/investasi`** (sejajar Riwayat · Rencana · Dompet; permintaan user saat implementasi), bukan di tab Other Dompet: grup `investasi` di `lib/wallet-groups.ts`, `DompetView` dipakai ulang dengan `scope="investasi"`.
- **Pasangan.** Dompet `stock` punya `funding_wallet_id` → dompet non-pinjaman (biasanya RDN/Investasi Pasif). Wajib untuk `stock`, null untuk tipe lain.
- **Beli/jual lewat transfer.** Tidak ada jenis transaksi baru. Beli = transfer `funding → stock`; jual = transfer `stock → funding`. Transfer bukan pemasukan/pengeluaran ([[transfer-not-income-expense]]).
- **Nilai dompet `stock` bukan dari view saldo.** Nilai = Σ(lembar × harga sekarang). Saldo view dompet `stock` (modal masuk − hasil jual) tidak ditampilkan. Nilai itu ikut Saldo total.
- **Satuan.** Input dan tampilan dalam **lot** (1 lot = 100 lembar); disimpan dalam **lembar** (`bigint`). Harga per lembar, rupiah utuh (`lib/money.ts`). Hanya saham BEI (kode huruf besar, `.JK` ditambahkan saat mengambil harga).

## Data (migrasi baru)
- `wallets.type` check ditambah `'stock'`; kolom `funding_wallet_id uuid references wallets(id) on delete restrict`; check: `(type = 'stock') = (funding_wallet_id is not null)`. Kepemilikan dompet pendanaan dicek di server action (FK tidak memeriksa pemilik).
- Tabel `holdings`: `id`, `user_id`, `wallet_id` (→ dompet `stock`, restrict), `symbol text` (`^[A-Z]{4,5}$`), `shares bigint > 0`, `avg_price bigint > 0`, `last_price bigint`, `last_price_at timestamptz`, `created_at`; unik `(wallet_id, symbol)`; RLS `user_id = auth.uid()`.
- RPC (security invoker, execute hanya `authenticated`), atomik:
  - `holding_buy(p_wallet, p_symbol, p_lots, p_price, p_use_buying_power, p_occurred_at)` — upsert posisi dengan harga rata-rata tertimbang (`round((s₀·a₀ + s₁·p)/(s₀+s₁))`); bila `p_use_buying_power`, catat transfer `funding → stock` sebesar `lots·100·price` dengan catatan "Beli BBCA 5 lot @9.000". "Sudah kupegang sebelumnya" = `p_use_buying_power false`.
  - `holding_sell(p_holding, p_lots, p_price, p_occurred_at)` — kurangi lembar (harga rata-rata tetap; baris dihapus bila jadi 0), catat transfer `stock → funding` sebesar hasil jual. Jual melebihi kepemilikan → error.
- **Ubah** dan **Hapus** posisi hanya koreksi data (lembar, harga rata-rata, atau hapus baris): tidak membuat transfer dan tidak mengubah buying power.
- Dompet `stock` yang masih punya posisi tidak bisa pindah tipe; diarsipkan boleh (posisi tetap, hilang dari total) — [[wallet-archive-not-delete]].

## Harga
- `lib/stock-price.ts` (satu-satunya modul yang tahu sumbernya): `fetchQuotes(symbols)` memanggil Yahoo Finance chart `https://query1.finance.yahoo.com/v8/finance/chart/<KODE>.JK?interval=1d&range=1d` paralel per kode (`Promise.allSettled`, maks 20 kode), membaca `regularMarketPrice` dan `regularMarketTime`. Endpoint tidak resmi dan tertunda ±10–15 menit untuk BEI — dipilih karena gratis dan tanpa API key. Gagal per kode tidak menggagalkan yang lain. **Diuji dulu dengan panggilan nyata sebelum diimplementasi.**
- `app/api/harga/route.ts` (GET `?s=BBCA,TLKM`): hanya untuk pengguna masuk (bukan proxy terbuka); hanya kode berformat valid; cache server ±60 detik; memperbarui `holdings.last_price/last_price_at` milik pengguna yang harganya berubah.
- Klien: refresh otomatis tiap 60 detik hanya saat tab terlihat, Dompet terbuka, dan bursa buka (`lib/market-hours.ts`, Asia/Jakarta, Senin–Jumat ±09:00–16:15; hari libur tidak ditangani, harga tinggal tidak berubah). Di luar itu satu kali ambil saat dibuka.
- Cadangan: SSR dan Saldo total memakai `last_price` tersimpan (jatuh ke `avg_price` bila belum pernah ada harga).

## Logika murni (`lib/portfolio.ts`, dites)
`lotsToShares`, `averagePrice(oldShares, oldAvg, addShares, price)`, `positionValue`, `portfolioSummary(holdings)` → `{value, cost, pl, plPct}`. `lib/queries.ts`: untuk dompet `stock`, `balance` diisi nilai portofolio dari `last_price`, sehingga `totalBalance` tidak berubah.

## UI
- Form dompet: jenis "Investasi Pasif"/"Investasi Aktif"; untuk aktif, field Saldo diganti picker **Buying power dari**.
- `WalletFace` dompet aktif: nilai portofolio besar + baris `Modal … · ±Rp … (±x,x%)` hijau/merah (token yang ada).
- Panel kanan dompet aktif: daftar **Portofolio** (kode, lot, rata-rata → sekarang, nilai, untung/rugi) di atas riwayat transfer. Baris dibuka (pola `useOpenRow`) menampilkan **Beli lagi · Jual · Ubah · Hapus**. Tombol **Tambah saham** → form: Kode, Jumlah lot, Harga beli per lembar, kotak "Sudah kupegang sebelumnya". Baris status harga: "Diperbarui 14:32 WIB · tertunda ±15 mnt" + tombol segarkan; "Pasar tutup" di luar jam; "tidak terbarui" bila sumber gagal.
- Mengikuti skill apple-design dan `motion/react`; teks UI Bahasa Indonesia, kamus `lib/i18n-en.ts` ikut diperbarui.

## Pengujian
Tes unit untuk `portfolio`, `market-hours`, validasi kode/jumlah (`lib/validation.ts`), dan parsing respons harga (fixture). RPC dicek manual lewat Supabase (beli, beli lagi → rata-rata, jual sebagian, jual semua, jual berlebih). Satu panggilan nyata ke sumber harga. Cek fungsional fitur di browser.

## Dokumentasi
Catatan memory baru `memory/dompet-investasi.md`, tautan di `README.md`, pembaruan `database.md` dan `screens.md`.

## Risiko
Endpoint harga tidak resmi bisa berubah/dibatasi → diisolasi di satu modul + cadangan harga tersimpan; sumber pengganti dipilih bila perlu.
