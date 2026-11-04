# Liquid glass dengan quick-liquid

Tanggal: 2026-11-04 · Status: menunggu review

## Tujuan
Semua permukaan kaca (`.glass`) mendapat refraksi latar asli dari paket `quick-liquid` (sudah terpasang, v0.1.2) di browser yang mendukungnya, tanpa mengubah tata letak, animasi `motion`, atau tampilan di browser lain.

## Keputusan pengguna
- Cakupan: **semua permukaan kaca**.
- **Safari (termasuk iPhone dan PWA) tetap seperti sekarang**: kaca buram `.glass` dari CSS. Tidak ada mesin quick-liquid yang dijalankan di sana.

## Fakta tentang paket (dari kode terpasang)
- Refraksi penuh memakai `backdrop-filter: url(#svg)`, hanya di Chromium (Chrome desktop dan Android). Safari dan Firefox tidak mendukungnya.
- `<LiquidGlass>` membungkus semua anak dalam satu `div.ql-content`; `LiquidGlassEngine` memaksa `position: relative` dan `overflow: hidden` pada elemen yang diberikan, mengatur `transform` untuk efek tekan, dan menambah lapisan efek (z 0–6) ke dalamnya.
- README: jangan beri `filter`, `opacity`, `mask`, `isolation` pada host kaca.
- Di Chromium, elemen dengan `backdrop-filter`, `filter`, `opacity < 1`, atau `mask` menjadi *backdrop root* bagi turunannya: lensa di dalam host yang masih ber-blur tidak melihat latar halaman.

## Rancangan
1. **`components/ui/GlassLens.tsx`** (komponen klien): lapisan `absolute inset-0 -z-10` sebagai anak pertama host, `pointer-events-none`, berisi satu `div` ukuran penuh tempat `LiquidGlassEngine` dipasang. Dengan itu `position: relative` / `overflow: hidden` dari mesin hanya mengenai `div` itu, bukan host. Props: `material` (preset paket), `radius` (px, sama dengan sudut host), `quality?`.
2. **Host tidak berubah.** Tiap permukaan menambah `<GlassLens … />` sebagai anak pertama. Host harus `relative` atau `fixed` (semua sudah begitu) dan membentuk konteks tumpukan sendiri (`fixed`, atau `relative z-0`); isinya otomatis di atas lensa.
3. **Aktif hanya bila didukung.** `lib/glass-support.ts`: `supportsRefraction(env)` mengembalikan true hanya bila browser mendukung `backdrop-filter: url()` (pengecekan fitur, bukan UA) dan `prefers-reduced-transparency` tidak aktif. Bila false, `GlassLens` tidak merender apa pun dan `.glass` bekerja persis seperti sekarang.
4. **`glass-live`**: saat lensa aktif, host diberi kelas `glass-live` di `app/globals.css` yang mematikan `backdrop-filter` dan latar gradien `.glass` miliknya (mencegah blur ganda dan backdrop root bersarang), tetapi mempertahankan `box-shadow` dan tepi. Kelas ditambahkan oleh `GlassLens` pada host (`parentElement`) setelah mount dan dilepas saat unmount.
5. **`lib/glass-config.ts`** (dites): `glassConfig(surface, appearance)` memetakan jenis permukaan ke konfigurasi paket. `bar` / `pill` / `segment` → material `thin`; `panel` (dialog, popover, panel header) / `sidebar` → `thick`; `card` (kantong dompet, kartu auth) → `regular`. `appearance` berasal dari tema aplikasi (`data-theme` light/dark atau sistem), bukan hanya media query; ada hook `useGlassAppearance()` yang mengamati perubahan `data-theme` dan `prefers-color-scheme`.
6. **Permukaan yang berubah ukuran** (lebar sidebar, dialog yang tumbuh dari tombol) memakai `quality: "low"` agar peta refraksi tidak dibuat ulang berat tiap frame. Bila dalam uji terasa patah-patah, permukaan itu tetap memakai `.glass` biasa (ditandai di bawah).
7. **Dialog dan popover memudar (opacity)**: refraksi baru penuh setelah animasi masuk selesai (saat opacity kembali 1). Ini diterima.

## Cakupan dan urutan
- **Tahap 1 (statis):** bar bawah HP dan tombol +, pil merek dan kluster tombol di header, `Segmented glass`, kartu di halaman masuk (`AuthVisual`).
- **Tahap 2 (beranimasi), setelah pengguna memeriksa tahap 1 di Chrome:** `Dialog`, `Popover`/`HeaderPanel`, kantong dompet (`WalletCard`), lalu sidebar. Sidebar kembali ke `.glass` biasa bila animasi lebarnya terganggu.
- Elemen yang bukan `.glass` (FlutedGlass di kartu Rekap, lensa aktif `glass-lens` di dalam bar) tidak berubah.

## Pengujian
- Vitest: `glassConfig` (peta jenis → material, `appearance`), `supportsRefraction` (didukung / tidak didukung / reduced-transparency).
- Verifikasi tampilan: hanya di panel browser (Chromium) pada halaman tanpa login (kartu di `/masuk`): lensa terpasang, host mendapat `glass-live`, tidak ada blur ganda, tidak ada galat konsol. Permukaan di dalam aplikasi, Android, dan Safari harus diperiksa pengguna.
- `npm test` dan `npm run build` hijau.

## Di luar cakupan
Mode CSS quick-liquid di Safari, gerakan/animasi paket (`LiquidPress`, `LiquidGroup`, jiggle, dan sebagainya), serta perubahan pada warna atau token kaca yang ada.

## Risiko
- Efek tidak terlihat di iPhone; manfaat nyata ada di Chrome desktop dan Android.
- Tiap permukaan menjalankan satu mesin; jumlah ≈ 6–8 sekaligus. Peta ukuran sama dipakai bersama oleh paket (refcount). Perlu dipantau di perangkat Android kelas bawah.
- Penyetelan visual (kekuatan refraksi, tint) butuh beberapa iterasi dan tidak bisa diverifikasi penuh dari sini.
- `package.json` dan `package-lock.json` sudah berubah karena pemasangan paket oleh pengguna dan belum di-commit; commit pertama pekerjaan ini membawanya.
