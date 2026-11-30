---
title: Design System
tags: [tamoney, design, apple]
updated: 2026-11-06
source: skill apple-design (.claude/skills/apple-design/) — WWDC "Designing Fluid Interfaces", HIG
---

# Design System

Gaya Apple (iOS/macOS) untuk web. Sumber prinsip: skill `apple-design`. Lihat [[apple-design-direction]] untuk alasan keputusan, [[screens]] untuk penerapan per halaman.

## Warna

Token semantik di `app/globals.css` (variabel `--c-*`, dipetakan ke kelas Tailwind lewat `@theme inline`). Terang/gelap mengikuti sistem, kecuali Pengaturan memaksa satu tema (`<html data-theme>` dari cookie `theme`); varian Tailwind `dark:` mengikuti aturan yang sama (`@custom-variant dark`).

| Token (kelas Tailwind) | Peran | Terang | Gelap |
|---|---|---|---|
| `primary` | Aksen (systemBlue) | `#007AFF` | `#0A84FF` |
| `positive` | Pemasukan (systemGreen, varian aksesibel) | `#248A3D` | `#30D158` |
| `negative` | Pengeluaran (systemRed, varian aksesibel) | `#D70015` | `#FF453A` |
| `tertiary` | Transfer (systemIndigo) | `#5856D6` | `#5E5CE6` |
| `warning` | Hampir habis ≥80%, tertinggal (systemOrange, varian aksesibel) | `#C93400` | `#FF9F0A` |
| `surface` | Kanvas halaman: kartu putih bertumpuk di atasnya | `#E9E9EB` | `#000000` |
| `inset` | Baris dan chip di dalam kartu (baris transaksi, tab, filter) | `#F3F3F5` | `#2C2C2E` |
| `card` | Kartu/list (secondarySystemGroupedBackground) | `#FFFFFF` | `#1C1C1E` |
| `surface-dim` | Fill: field, segmented control | rgba(118,118,128,.12) | .24 |
| `outline` | Separator hairline | rgba(60,60,67,.18) | rgba(84,84,88,.6) |
| `on-surface` / `on-surface-variant` | Label / secondaryLabel | `#000` / 60% | `#FFF` / 60% |

`*-container` = tint 12–20% dari warna dasarnya. Kartu dompet memakai gradien per jenis (`components/wallets/style.ts`): bank biru, e-wallet hijau, tunai oranye, lainnya abu.

Token lain: `thumb` (jempol segmented; putih / `#636366`), `gray` (systemGray, lapisan tombol Catat saat menu terbuka), `pink` (systemPink, tab Pengeluaran di form).

**Palet ilustrasi** berdiri di luar token semantik dan sengaja tidak mengikuti terang/gelap: gradien kartu dompet (`wallets/style.ts`), gradien slide Wrapped, mesh `AuthVisual`, garis `LoadingScreen`, dan `CATEGORY_COLORS` (warna irisan donat, `analytics/Charts.tsx`, satu definisi). Jangan memakainya untuk UI biasa; warna UI biasa = token di atas.

## Radius & elevasi

| Radius | Dipakai untuk |
|---|---|
| 6 | checkbox, sel heatmap, batang chart kecil |
| 8 | tile ikon baris, thumb segmented |
| 10 | field kecil, wadah segmented, bone |
| 12–14 | tooltip, kartu (14 = inset grouped), field 14 |
| 16 | kartu dompet, tombol ikon besar |
| 20 | panel overlay (dropdown, popover) |
| 24–28 | dialog desktop, wadah besar (28) |
| `full` | tombol, tab, pil, avatar |

Pengecualian terdokumentasi: 26 (sidebar glass) dan 32 (bingkai halaman auth, konsentris dengan panel 28 + padding). Jangan menambah nilai di luar tabel.

Elevasi: kartu datar (tanpa bayangan). Bayangan hanya untuk yang melayang di atas halaman, lewat token `@theme`: `shadow-pop` (chip, tooltip, FAB), `shadow-overlay` (panel dropdown), `shadow-dialog` (dialog, sheet), `shadow-cta` (satu aksi utama biru yang melayang). Di luar itu hanya bayangan seni kartu (dompet, `AuthVisual`).

## Tipografi

- Gaya **Modern Precision (Mercury / Linear / Revolut)** (`[[tipografi-editorial-wealth]]`): kombinasi tiga Google Fonts via `next/font/google` di `app/layout.tsx`:
  - **Heading & Saldo Hero (`--font-display`):** `Manrope` (variabel, bobot 700 di `.font-display` dan `.large-title`). Bentuk angka padat dan rapi sehingga nominal jutaan tidak memakan banyak lebar layar HP.
  - **UI & Body (`--font-sans`):** `Geist` (variabel). Dipasang di `<body>` (`font-sans antialiased`).
  - **Angka Detail / Kartu / Tabel (`--font-mono`):** `Geist_Mono` (variabel). Dipakai untuk nomor kartu, kode/serial struk, dan baris angka teknis.
- Kelas & token di `app/globals.css`: `@theme inline` memetakan `--font-display`, `--font-sans`, `--font-mono`; `@utility font-display` mengatur `font-family: var(--font-display), sans-serif; font-weight: 700; letter-spacing: -0.025em; text-wrap: balance;`. `.large-title` memakai `--font-display` bobot 700.
- Hierarki: `font-display` dipakai untuk wordmark TaMoney, `h1` halaman, judul section utama (`h2`/`h3` hero kartu), dan nominal saldo hero. `font-sans` dipakai untuk seluruh label, tombol, form input, navigasi, paragraf, dan daftar transaksi.
- Ikon: **Lucide** (`lucide-react`), dipilih lewat `components/ui/Icon.tsx`. Nama ikon di kode/database masih nama Material Symbols (mis. `account_balance_wallet`) dan dipetakan ke Lucide di sana; `filled` untuk status aktif. Alasan memilih Lucide (bukan Feather/Material) belum dicatat: tulis di sini. Jangan tambah glyph generik "AI" (sparkle, bintang, petir) tanpa alasan.
- Semua nominal Rupiah, persentase, tanggal, dan nomor rekening/kartu memakai `tabular-nums` agar angka sejajar rapi secara vertikal.
- Huruf kapital + tracking hanya untuk judul grup gaya iOS Settings (Pengaturan, header grup di Picker/Filter, header hari). Label di atas angka besar (Saldo total, Total terkumpul, Tagihan tersisa, Gaji bulan ini) memakai huruf biasa.
- Tanpa emoji di teks UI. Pengecualian: emoji avatar pilihan pengguna dan `😾` di ucapan kucing (persona maskot).

## Layout

Gaya **kartu bertumpuk** di atas kanvas **mesh gradient pastel lembut** (`--c-canvas-bg` di `app/globals.css`, versi gelap halus di dark mode, solid saat `prefers-contrast: more`), kartu putih `card` di atasnya, tanpa border dan tanpa bayangan (lihat [[redesign-kartu-bertumpuk]] dan [[redesign-navigasi-rail]]).

- **Kolom tengah** maks 1200px (margin kiri-kanan ikut lebar layar). Desktop memiliki top bar 3 kolom (logo kiri, pil `SubNav` sub-menu tengah, pil notifikasi + `AccountMenu` kanan) dan rail ikon vertikal 4 menu utama di sisi kiri (`SideRail`). Halaman berbingkai memakai grid 2 kolom × 3 baris (`440px` kiri, sisa kanan, jarak 16px).
- **Radius:** kartu besar 24, pil nav/rail/bar bawah 28, baris dan chip di dalam kartu 16 / pil penuh, ubin ikon 10.
- **Kartu saldo (desktop) / Kartu profil (HP)** (`ProfileCard`): di desktop (`BalanceCard`) hanya menampilkan label "Saldo total", nominal hero, dan tombol mata; avatar + menu Pengaturan/Keluar (`AccountMenu`) dan bel notifikasi berada di pojok kanan atas. Di HP tetap memakai `ProfileAccordion` lengkap. Pinjaman tidak ikut total.
- **Desktop (≥ 768px), Riwayat & Dompet:** kontainer setinggi layar (`h-dvh`) dan **halaman tidak pernah scroll**; kartu mengisi tinggi itu (responsif) dan bagian yang panjang scroll **di dalam kartunya** (ringkasan, daftar transaksi, tumpukan kartu, detail dompet), seperti *clip content* di Figma. Halaman lain (Rencana, Pengaturan) tetap scroll sebagai halaman.
- **HP:** satu kolom, halaman scroll biasa; **tanpa top bar** di halaman berbingkai (kartu profil membuka accordion: panah = Pengaturan + Keluar, lonceng = notifikasi (`ProfileAccordion`; tanpa tombol mata)), halaman lain tetap memakai kartu nav ringkas di atas; tab bar kapsul bawah (menu aktif = pil biru dengan label; saat scroll ke bawah mengecil jadi tiga ikon di tengah, tap = kembali normal) + tombol `+` bulat.
- **Baris** (`TxCard`): kartu `inset` radius 16, ubin ikon putih 40px, judul 15 medium, nominal 15 semibold (pemasukan hijau, pengeluaran warna teks). Tekan baris → **terbuka**: baris menyempit dan muncul kotak edit (biru) + hapus (merah) 64px; satu baris terbuka sekaligus, tutup dengan klik di luar atau Esc.
- **Kartu yang berputar** (`FlipPanel`, `components/ui/FlipPanel.tsx`): kartu `rotateX 180°` jadi form, judul + ×; muka yang membelakang juga dibuat transparan + `inert` di tengah putaran (`backface-visibility` saja tidak menyembunyikan anak berlapis sendiri di Safari); hanya desktop, di HP form tetap dialog. Dipakai Riwayat (`CatatFlip` + `CatatButton` di `QuickAdd`: kartu ringkasan jadi form Catat, tombol bawah kolom jadi Simpan `form="catat-form"`) dan Dompet (kartu daftar jadi form dompet, `form="wallet-form"`). Formnya diberi prop `external` (tanpa tombol simpan sendiri).
- **Kartu For You** (`ForYouCard`): judul + tombol ‹ › bulat (`inset`, 40px), halaman scroll-snap horizontal, pagination pil (aktif 40px, lainnya 8px) yang terisi oleh timer 7 dtk dan berputar tak berujung (setelah halaman terakhir kembali ke pertama). Bagian diukur lalu dikemas per halaman menurut sisa tinggi (`packPages`, bagian `alone` selalu satu halaman). Putih polos, tanpa gradien; animasi sebatas muncul pelan, batang tumbuh, angka menghitung naik, berlaku di semua halaman dan hanya sekali per halaman (`seen` per bagian; refresh mengulang).
- **Chip filter ikon:** `MultiSelect`/`SingleSelect` dengan prop `icon` (trigger hanya ikon + chevron; nama aksesibel tetap labelnya). Tinggi chip, kotak cari, dan Reset di dalam kartu: **40px**.
- Judul hari di daftar: huruf biasa 13px abu (bukan kapital).
- Field: fill abu `rounded-[10px]`, tinggi min 44px (target sentuh), ring biru saat fokus. Chip filter di dalam kartu: `Popover variant="chip"` (h32, `inset`).

## Liquid Glass

Shell mengambang di atas konten (gaya iOS 26), dibuat dari bagian Materials skill apple-design (tidak ada skill liquid-glass terpisah):

- `.glass`: badan tipis translucent (gradien atas→bawah), `blur(14px) saturate(190%)`, rim spekular terang di atas (inset 1px), tepi halus, bayangan ambient dalam.
- `.glass.glass-thick`: untuk permukaan besar (popover bulan, menu akun): blur 40px + badan lebih padat agar teks di belakang tidak bersaing.
- `.glass-lens`: "lensa" yang menandai item aktif di sidebar/tab bar; berpindah dengan `layoutId`.
- Tooltip/chip kecil di atas konten terang: **solid** (`bg-card`), bukan glass, demi keterbacaan.
- Reduce transparency → solid.

Dipakai: dialog/sheet, panel bel dan akun (`HeaderPanel`), popover, halaman auth. Shell Riwayat/Dompet (nav, tab bar HP) sudah memakai kartu solid, bukan glass.

### Refraksi quick-liquid (Chromium saja)
- Permukaan `.glass` tertentu (pil merek dan kluster header, tab bar HP, kartu auth) memasang `GlassLens`: refraksi SVG sungguhan di belakang isi. Di browser lain `.glass` apa adanya. Detail dan cara menambah permukaan baru: [[liquid-glass-quick-liquid]].

### FlutedGlass (WebGL)
- `components/ui/FlutedGlass.tsx`: kaca beralur ("reeded") di atas gradien biru→hijau yang bergeser; kolam cahaya mengikuti pointer saat hover. Dulu hanya dipakai di `RekapCard`; kartu itu sudah tidak dipakai (rekap kini halaman kartu For You), jadi komponen ini tidak dipakai halaman mana pun. Jatuh ke gradien biasa bila WebGL tidak ada. Jangan dipakai di permukaan lain.

## Material

- `.material` = `backdrop-filter: blur(20px) saturate(180%)` + latar semi transparan. Dipakai untuk sidebar, header, tab bar, menu akun. Konten menggulir di bawahnya.
- `prefers-reduced-transparency` → solid; `prefers-contrast: more` → solid + border kontras.
- Dialog/sheet: scrim gelap (tugas modal), panel solid.

## Motion (motion.dev, `motion/react`)

Konstanta di `components/ui/MotionProvider.tsx`:

| Nama | Nilai | Dipakai untuk |
|---|---|---|
| `SPRING` (default) | `bounce 0, duration 0.35` (damping 1.0) | Hampir semua: dialog, highlight nav, segmented |
| `SPRING_MOMENTUM` | `bounce 0.2, duration 0.4` | Hanya setelah gestur ber-momentum (sheet dilempar) |

- `MotionConfig reducedMotion="user"`: dengan reduce motion, transform dimatikan — tinggal fade.
- **Tekan:** `whileTap` scale 0.97 (tombol), 0.9 (ikon) — umpan balik saat pointer-down.
- **Sheet mobile** (`Dialog` < 768px): drag Y 1:1, elastic atas 0.05 (rubber-band), tutup bila `offset + project(velocity) > tinggi/2` dengan fungsi proyeksi Apple (`d = 0.998`).
- **Dialog desktop:** muncul dari posisi tombol pemicu (`useDialog().show(e)` → `origin`) dan kembali ke sana saat ditutup (jalur simetris).
- **Navigasi:** thumb segmented pindah dengan `layoutId`; tab bar HP menganimasikan lebar pil aktif (`layout`, spring).
- **Baris terbuka** (`TxCard`): lebar tombol aksi dianimasikan spring 0.35s — satu-satunya pengecualian dari "hanya transform/opacity", karena baris harus menyempit, bukan bergeser.
- **Flip kartu dompet:** vertikal (`rotateX 180°`, spring 0.75s), dua sisi `inert` bergantian.
- **Kontrol:** segmented & pill filter punya state hover, tekan (scale), fokus; popover tumbuh dari pemicunya, Esc/klik luar menutup.
- **Angka:** `Money` menganimasikan dari nilai di layar ke nilai baru (spring 0.6s).
- **Masuk list:** `FadeIn` opacity + 8px, stagger 30ms (maks 10 item).
- Hanya animasi `transform`/`opacity`.
- **Loop yang diizinkan** (tiap loop menandai state nyata dan berhenti saat state selesai; selain ini tidak ada animasi berulang, termasuk `AuthVisual` yang tampil sekali):
  - Spinner `LoadingScreen`: menunggu data pertama. Kandidat paling lemah karena 12 garis warna-warni murni dekoratif.
  - Shimmer `Skeleton`: menandai konten yang sedang dimuat.
  - Spinner `SlideToSave` dan `Period`: simpan/hitung sedang berjalan.
  - Caret `AmountPad`: hanya saat user mengetik nominal.

## Komponen inti — wajib dipakai, tanpa kontrol bawaan perangkat

Tidak ada `<select>`, `<input type="date|month">`, `confirm()`/`alert()` atau tombol/field ad-hoc di halaman. Semua lewat `components/ui/`:

| Kebutuhan | Komponen | Catatan |
|---|---|---|
| Tombol | `Button` | variant `primary · tonal · ghost · outline · danger · destructive`; size `lg` (52px, CTA halaman/auth) · `md` (44px, form & dialog) · `sm` (32px, aksi baris). Jangan override tinggi lewat className. |
| Tombol ikon | `IconButton` | warna via `tone` `muted · primary · inherit` (inherit = di atas kartu berwarna). Jangan beri `text-*` lewat className — dua kelas warna saling bertabrakan. |
| Field teks | `Input`, `PasswordField` (toggle mata), `AmountInput` (Rp + titik ribuan), `SearchField` (tombol hapus sendiri) | semua memakai `fieldClass`: tinggi 48px, `rounded-[14px]`, fill abu, ring biru saat fokus. Label lewat `Field`. |
| Pilihan satu | `Picker` | pengganti `<select>`: tampil seperti Input, listbox glass, cari otomatis bila > 8 opsi, ↑/↓/Enter/Esc, nilai via input hidden. |
| Tanggal | `DateField` | pengganti `<input type="date">`: kalender glass (`MonthGrid`), tombol "Hari ini". Rentang: `RangeCalendar` (memakai `MonthGrid` yang sama). |
| Filter | `MultiSelect`, `SingleSelect` (`components/analytics/Filters.tsx`) di atas `Popover` | checklist / radio dengan tanda `Mark`. |
| Konfirmasi | `useConfirm()` | dialog sendiri (sheet di mobile); `destructive` untuk tindakan tak bisa dibatalkan. |
| Baris transaksi | `TxCard` + `useOpenRow` (`components/transactions/TxCard.tsx`), aksi lewat `TxActions tiles` | dipakai Riwayat dan Dompet; `TxRow` lama masih dipakai halaman kategori dan pos budget |
| Shell | `AppShell`, `NavCard`, `NavSlot`, `CatatButton` (di `QuickAdd`), `ProfileCard` | `CatatButton` membuka menu foto/manual dari mana pun ia diletakkan |
| Lainnya | `Segmented`, `Dialog` + `useDialog`, `Popover`, `Money`, `FadeIn`, `Card`/`Label`/`EmptyState`, `Bone`/`ListBones`, `Icon` | |

`EmptyState`: judul + satu kalimat yang menyebut penyebab atau langkah yang mengisinya ("Pengeluaran yang dicatat di periode ini akan muncul di sini"); bila ada aksinya, taruh tombolnya di bawah. Judul sendirian tidak cukup. Teks CTA tanpa panah (`Mulai`, bukan `Mulai →`).

## Pola perencanaan
- **Bar pos** (`PosRow`): `scaleX` dari kiri; level ok=primary, warn=warning, over=negative, saved=positive.
- **Cincin progres** (`Ring` di `components/goals/GoalList.tsx`): `pathLength` dianimasikan; hijau saat tercapai.
- **Avatar** (`components/ui/Avatar.tsx`): emoji di lingkaran gradien `CARD_COLORS`, atau inisial abu. Tanpa foto.
- **Form**: semua form `method="post"` + `onSubmit` (`useFormDone`) — submit sebelum hidrasi tak pernah menaruh isi field di URL.

## Halaman auth
Layout terbelah (`app/(auth)/layout.tsx`): panel form kiri (pill logo, judul tengah + subjudul, field berlabel, tombol `lg`), panel visual kanan ≥1024px (`components/auth/AuthVisual.tsx`): kartu UI TaMoney melayang di atas mesh biru — muncul bertahap sekali, tanpa animasi berulang. Tanpa login sosial.
