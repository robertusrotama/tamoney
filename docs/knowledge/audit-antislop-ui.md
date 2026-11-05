---
title: Audit antislop-ui
tags: [tamoney, design, audit]
type: audit
updated: 2026-11-05
source: skill antislop-ui (+ core antislop)
---

# Audit design system vs antislop-ui

Dipindai: `docs/knowledge/design-system.md`, `app/globals.css`, `app/**`, `components/**`. Hanya baca, belum ada kode yang diubah. Kaitan: [[apple-design-direction]], [[liquid-glass-quick-liquid]], [[brand-tamoney]].

## Kesimpulan

Bukan AI slop klasik. Tidak ada gradien ungu-biru sebagai identitas, bento, kartu "Most Popular", fake terminal, strip kiri berwarna, badge eyebrow, atau background grid di app. Paletnya Apple system, tipografinya system-ui, dan setiap keputusan punya alasan tertulis di doc. Risikonya ada di tiga area: **glass di mana-mana**, **loop tanpa henti**, dan **data contoh yang terlihat seperti data asli**.

## Temuan, urut prioritas

### P1 — melanggar rule

| # | Temuan | Bukti | Rule | Saran |
|---|---|---|---|---|
| 1 | **[Diputuskan: dibiarkan]** Glass sengaja dipertahankan oleh pemilik (2026-11-05); tidak diubah. **Glass jadi karakter, bukan aksen.** Sidebar, tab bar, kapsul header (2), dialog, panel header, pemilih bulan, popover, Picker, plus 4 `GlassLens`, plus `.material`. Doc sendiri menyebut semuanya "dipakai". Cap di rule: 1–2 elemen. | `Nav.tsx:61,229`, `layout.tsx:45,50`, `Dialog.tsx:121,147`, `HeaderPanel.tsx:70`, `AuthVisual.tsx:28` | R-10 | Pilih 1–2 permukaan yang memang mengambang di atas konten (tab bar HP, sidebar). Kapsul header, popover, dan listbox jadi solid `bg-card`. Doc sudah menerapkan ini untuk tooltip: perluas ke yang lain. |
| 2 | **Loop tanpa henti tidak terdaftar di doc**: spinner `LoadingScreen` (rotate infinite 2.4s), shimmer `Skeleton`, spinner `SlideToSave` & `Period`, caret berkedip `AmountPad:174`. Semuanya menandai state nyata (loading, mengetik), jadi sah. Masalahnya doc Motion tidak menyebut satu pun loop. | `LoadingScreen.tsx:37`, `Skeleton.tsx:17`, `SlideToSave.tsx:94`, `Period.tsx:174`, `AmountPad.tsx:174` | R-19 | Tambah bagian "Loop yang diizinkan" di doc dengan alasan tiap loop. Tidak ada yang perlu dihapus. Kandidat paling lemah: `LoadingScreen` 12 garis warna-warni, murni dekoratif. |
| 3 | **Data contoh tampak asli di UI**: `Rp 48.750.000`, `+8,4% bulan ini`, `BCA Rp 32.500.000 •••• 8821`, `Makan siang −Rp 25.000`, bar 7 hari dari array `BARS` tetap. Delta 8,4% tidak punya periode pembanding. | `AuthVisual.tsx:64-110`, `BARS` baris 10 | R-17, R-38 | Komponen sudah `aria-hidden` dan dekoratif, jadi risikonya rendah. Tetap: hapus chip delta (tren palsu), dan catat di doc bahwa angkanya ilustrasi. |
| 4 | **Doc tidak sinkron dengan kode.** Doc bilang ikon = Material Symbols Rounded; kode sudah Lucide (`lucide-react`, commit `728fbf1`). Nama ikon di kode masih nama Material (`account_balance_wallet`) yang dipetakan ke Lucide. | `design-system.md:34`, `Icon.tsx:95` | R-04, R-06 | Perbarui doc. Lucide ada di daftar tell skill ("Lucide Icons"): tulis alasan pilihannya, bukan hanya "sudah ganti". |

### P2 — perlu alasan tertulis atau dirapikan

| # | Temuan | Bukti | Rule |
|---|---|---|---|
| 5 | **Radius 16 nilai berbeda**: 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 24, 26, 28, 32 px, plus `rounded-full` 82×. Doc hanya mendefinisikan 14, 10, 8. 9px, 7px, 5px, 6px muncul tanpa token. | hasil hitung `rounded-*` | R-11 |
| 6 | **Bayangan tersebar dan hardcoded**: 10+ nilai `shadow-[...]` berbeda, `Dialog` memakai `shadow-2xl` di atas bayangan `.glass` yang sudah dalam. Doc bilang "tanpa border/shadow" untuk kartu: itu benar, tapi overlay punya bayangan sendiri-sendiri. | `Dialog.tsx:121,147`, `HeaderPanel.tsx:70`, `Nav.tsx:181` | R-12 |
| 7 | **Hex hardcoded di luar token**: `CATEGORY_COLORS` (7 hex), `LoadingScreen` DASHES (5 warna), `wallets/style.ts` (~16 hex), `Segmented`, `QuickAdd`, `TxForm:100`, `AuthVisual`. Hex Apple yang sama dengan `--c-*` ditulis ulang tanpa varian gelap/terang. | `Charts.tsx:8`, `LoadingScreen.tsx:24` | R-29 |
| 8 | **Palet aktif lebih dari 3 + aksen**: primary, positive, negative, warning, tertiary (indigo), ditambah 7 warna kategori, 6 warna kartu dompet, 7 gradien Wrapped. Fungsional di app (semantik uang), tapi Wrapped dan kartu dompet berdiri di luar sistem. | `WrappedStory.tsx:16-22`, `style.ts` | R-29 |
| 9 | **Kicker uppercase + tracking** di 12+ tempat: judul grup Pengaturan, "TOTAL TERKUMPUL", "TAGIHAN TERSISA", header grup transaksi, header hari, heatmap. Ini pola yang disebut di skill ("HOW IT WORKS"). Di iOS Settings memang ada, tapi di sini dipakai juga untuk label stat. | `BillList.tsx:125`, `GoalList.tsx:169`, `BudgetView.tsx:64` | R-06 |
| 10 | **Emoji dekoratif di copy**: `Cuan! 💰`, `Meong~ 🐾`, `Aduh geli! 😾`, `✓` di notifikasi Pintasan. 23 emoji avatar adalah pilihan user (sah). Emoji pet sudah persona kucing, tapi 💰 dan 🐾 tetap generik. | `CatPet.tsx:13,66` | R-04 |
| 11 | **Tombol/CTA dengan panah teks**: `{cta} →` di empty state dashboard. | `PlanCards.tsx:27` | R-08 |
| 12 | **Empty state generik**: ikon 40px opasitas 60% + judul, tanpa penyebab pada beberapa: "Belum ada token", "Belum ada pengeluaran", "Tidak ada yang perlu ditinjau", "Tidak ada transaksi di periode ini". Yang bagus: "Buat dompet pertama" (ada langkah berikut). | `pintasan/page.tsx:43`, `CategoryPanel.tsx:24`, `InboxList.tsx:134` | R-27 |
| 13 | **Tiga card sama bentuk** di `PlanCards`: Budget, Tagihan, Goals dengan ikon biru + chevron + isi. Isinya memang berbeda (angka, daftar, cincin), jadi ini variasi alami, tapi grid `sm:2 xl:2 2xl:3` identik tinggi. | `PlanCards.tsx:28-43` | R-14 |

### P3 — kecil / catatan

- `FlutedGlass` (WebGL) hanya dipakai di `RekapCard`; kucing 3D di pet dan Wrapped. Dekorasi berat, tapi punya fungsi identitas (maskot, rekap). Pastikan ada alasan tertulis di doc; saat ini `FlutedGlass` tidak disebut di design-system.md.
- `AuthVisual` memakai garis diagonal `repeating-linear-gradient` ("hatching") dan mesh radial biru-indigo-cyan: ini mendekati "blue-purple gradient" di skill. Dibenarkan karena mesh itu identitas kartu dompet bank, tapi alasannya hanya tersirat ("like the reference's hatching").
- `LoadingScreen` dengan 8 kalimat bercanda ("Ngumpulin receh di bawah kasur…") adalah suara merek yang jelas, bukan slop. Tetap perlu `aria-live` kalau belum ada.
- `--font-mono: var(--font-sans)`: aman, tidak ada mono-as-aesthetic.
- Teks `text-white/75` dan `/70` di atas gradien (AuthVisual, Wrapped) perlu cek kontras 4.5:1 untuk teks 10–13px.

## Yang sudah bersih

| Rule skill | Status |
|---|---|
| Gradien ungu-biru sebagai identitas (R-01) | Tidak ada di app; hanya Wrapped/auth/kartu dompet, dan itu konteks khusus. |
| Glow di mana-mana (R-13) | Tidak ada `drop-shadow` atau halo warna. Satu shadow berwarna `0_6px_16px_-6px_rgb(0_122_255/0.7)` untuk satu tombol. |
| Bento, "Most Popular", logo bar, fake terminal | Tidak ada. |
| Strip kiri berwarna | `grep border-l-*` kosong. |
| Badge eyebrow di atas H1 / pill "AI Powered" | Tidak ada. |
| Dashboard shell + stat card + chart default | Beranda adalah heatmap + filter + riwayat, dibangun untuk satu keputusan (cek pengeluaran periode ini). Bukan empat stat card. |
| Dead nav / kontrol mati | Tidak ada `href="#"`, TODO, "Segera". |
| Placeholder form | Jujur: "Contoh: BCA, GoPay, Tunai", "Pilih dompet", "BB/TT". Tidak ada John Doe atau example.com. |
| Dark mode tanpa alasan | Mengikuti sistem, bisa dipaksa di Pengaturan. |
| Motion berlebihan | Spring tunggal `bounce 0`, reduced-motion hormat, doc menulis alasan tiap animasi. |
| Pill di semua elemen | `rounded-full` hanya untuk tombol, tab, tile; kartu 14px. |

## Daftar kerja yang disarankan

1. Kurangi glass ke 2 permukaan; sisanya solid (temuan 1). Ini perubahan paling terlihat.
2. Tambah bagian "Loop yang diizinkan" di `design-system.md` dengan alasan tiap loop (temuan 2).
3. Hapus chip delta 8,4% di `AuthVisual` dan tandai angkanya ilustrasi (temuan 3).
4. Perbarui doc: Lucide, FlutedGlass, skala radius (14/12/10/8 + full + overlay 20/24), skala bayangan (temuan 4–6).
5. Pindahkan `CATEGORY_COLORS` dan `DASHES` ke token `--c-*` (temuan 7).
6. Tulis ulang empty state tanpa cause dengan satu aksi (temuan 12).

## Status eksekusi (2026-11-05)

P1: #1 glass dibiarkan atas keputusan pemilik; #2 loop didaftarkan di doc; #3 chip delta dihapus dan `AuthVisual` ditandai ilustrasi; #4 doc disinkronkan (Lucide, FlutedGlass).

P2:
- #5 radius: outlier 5/7/9/18 → 6/8/10/16–20, skala ada di `design-system.md`. 26 (sidebar glass) dan 32 (bingkai auth) dibiarkan sebagai pengecualian.
- #6 bayangan: token `shadow-pop/overlay/dialog/cta`; bayangan seni kartu dompet dan `AuthVisual` dibiarkan.
- #7 hex: `thumb`, `gray`, `pink` jadi token. `CATEGORY_COLORS`, kartu dompet, Wrapped, `LoadingScreen` dibiarkan dan dicatat sebagai palet ilustrasi.
- #8 palet: dicatat sebagai palet ilustrasi di doc.
- #9 kicker: 4 label stat jadi huruf biasa; header grup gaya iOS Settings dipertahankan.
- #10 emoji: 💰 dan 🐾 dihapus dari ucapan kucing (en ikut); 😾 dipertahankan sebagai persona.
- #11 panah: `{cta} →` di PlanCards dihapus.
- #12 empty state: token, pengeluaran, inbox, dan chart periode kini punya kalimat penyebab/langkah (id + en).
- #13 PlanCards: tidak diubah; isinya sudah berbeda bentuk (angka, daftar, cincin).
