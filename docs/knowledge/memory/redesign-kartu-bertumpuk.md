---
title: redesign-kartu-bertumpuk
tags: [tamoney, memory, design]
type: decision
updated: 2026-11-06
---

Riwayat (`/`) dan Dompet (`/dompet`) didesain ulang mengikuti Figma (file "Untitled", halaman **Redesign – Simple**, referensi 21st.dev "Card Stack Portfolio"): kanvas abu `#E9E9EB`, kartu putih radius 24, satu aksen biru, baris abu muda `inset`, kolom tengah 1120px dengan kolom kiri 460px.

Keputusan dari komentar di Figma:
- **Baris transaksi terbuka:** tekan baris → menyempit dan muncul kotak edit (biru) + hapus (merah). Berlaku di Riwayat dan Dompet (`TxCard`).
- **Dompet:** kartu depan/belakang seperti desain, bisa diklik untuk detail; **flip vertikal** (`rotateX`); sisi belakang punya tombol "Ubah detail kartu".
- **Quick catat tetap yang lama** (isi `CatatFlow`), tetapi di desktop tampil sebagai **kartu ringkasan yang di-flip** (bukan modal); tombol Catat di bawah kolom jadi Simpan. Di HP dan di halaman tanpa kartu itu tetap dialog.
- **Periode hanya lewat heatmap;** tanpa panel Kibana dan tanpa kontrol urut di Riwayat (tidak ada di Figma).
- **HP tanpa top bar** di halaman berbingkai: foto profil membuka menu akun.
- **Bel notifikasi** pindah ke kartu profil (samping ikon mata) di desktop dan HP; di halaman tanpa kartu profil tetap di kartu nav.
- **Ringkasan = kartu "For You"** (judul, ‹ ›, halaman, pagination pil dengan timer): halaman ringkasan periode (dikemas adaptif) + halaman rekap periode yang sama (mengikuti pilihan di heatmap, dibandingkan dengan periode sebelumnya). Konsep story Wrapped diganti kartu ini: putih polos tanpa gradien, animasi sederhana.
- **Filter Riwayat:** Jenis berteks; Kategori, Dompet, Urutkan berupa ikon dropdown sejajar.
- **Tambah Dompet** di bawah daftar dan membalik kartu daftar jadi form (seperti Catat); tombol ubah di belakang kartu dihapus.
- **Kontainer setinggi layar** (desktop): halaman tidak scroll, scroll hanya di dalam kartu (*clip content* seperti frame "Dompet Closed"); kotak tetap responsif. HP scroll sebagai halaman.

**Why:** User ingin tampilan lebih simpel dan konsisten dengan desain Figma buatannya; scroll level halaman dianggap merusak komposisi kartu.

**How to apply:** Halaman baru yang berbingkai dua kolom ditambah ke `isFramed` (`components/shell/active.ts`) dan menaruh `<NavSlot/>` di kolom kirinya; kartu yang panjang diberi `md:min-h-0 md:flex-1 md:overflow-y-auto`. Detail komponen ada di [[design-system]] dan [[screens]].

Catatan sampingan:
- Tab nav berlabel **Riwayat** (mengikuti frame "History" di Figma); rutenya tetap `/`. Ganti label di `NAV_ITEMS` bila ingin kembali ke "Analitik".
- Tombol "Hapus" di desain = **Arsipkan** (dompet tidak dihapus, [[wallet-archive-not-delete]]).
- Tombol Catat desktop sekarang hanya di kolom kiri Riwayat dan di samping nav halaman lain; tidak ada di Dompet (sesuai desain).
- Heatmap tampil di HP juga (di bawah kartu profil): periode kini hanya dipilih lewat heatmap, label periode di ringkasan berupa teks.
- `RekapCard` + `FlutedGlass` + `CatPet` tidak dipakai lagi. Story Wrapped lama (`/rekap`, `WrappedStory`, `RekapMotion`, kucing 3D) **masih ada tapi tanpa tautan** dari UI; hapus bila memang sudah tidak diperlukan.
- Drag-geser lensa tab bar HP dihapus; sidebar dan cookie `sb_collapsed` dihapus. Lihat [[nav-tiga-menu]] dan [[mobile-fab-bottom-nav]].

## Rencana (dua kolom, mengikuti Dompet)
`/rencana` kini berbingkai (`isFramed`): kiri nav + profil + kartu daftar dengan tab **Budget | Goals | Tagihan** (pos, goal, tagihan sebagai daftar yang bisa dipilih), kanan detail item terpilih (pos: ringkasan periode + "Dipakai untuk" + transaksi; goal: `GoalCard`; tagihan: `BillRow`). Tombol tambah (Catat gaji / Buat goal / Tambah tagihan) di bawah kolom kiri, tetap `data-add` untuk + di HP. Komponen: `components/plan/RencanaView.tsx`, data pos di `lib/pos-detail.ts`. `PlanTabs`, `BudgetView`, `GoalList`, `BillList` (daftar lamanya) dihapus; `/budget/[pos]` masih ada tapi tanpa tautan.

## Bingkai bersama (shell persisten) — 2026-11-06
Riwayat, Rencana, dan Dompet berbagi **satu bingkai di layout** (`AppShell` di `components/shell/Nav.tsx`): kartu nav + kartu profil ada di kolom kiri dan **tidak pernah di-mount ulang** saat pindah tab; halaman hanya mengirim kontainernya sendiri sebagai fragment langsung ke grid layout.

- Grid: `md:grid-cols-[460px_minmax(0,1fr)] md:grid-rows-[auto_auto_minmax(0,1fr)_auto]`; nav row 1, profil row 2 (dari layout). Kartu kiri halaman `md:col-start-1 md:row-start-3`, tombol bawah `md:row-start-4`, kolom kanan `md:col-start-2 md:row-span-4 md:row-start-1`.
- `NavSlot` dihapus; `ProfileCard` dirender di `app/(app)/layout.tsx` (data dari wallet aktif + profil layout), halaman tidak lagi mengambil profil sendiri. `ApprovalCard` masuk lewat prop `approval` ke `AnalyticsView`.
- `loading.tsx` tiap halaman hanya berisi kerangka kontainer yang berubah (bukan nav/profil).
- `template.tsx` menganimasikan kontainer halaman saja, bergeser dari sisi menu tujuan (arah dari indeks menu sebelumnya); saat skeleton diganti halaman asli hanya fade.
- Pil aktif **bergeser** (`layoutId`): nav desktop `nav-pill`, tab bar HP `tab-pill`, tab dalam `dompet-tab` / `rencana-tab`.
- `MENU_ROUTES` (Warmup) kini mengikuti `NAV_ITEMS`; sebelumnya menunggu `/pengaturan` yang tidak pernah di-prefetch sehingga layar loading awal selalu menunggu batas 15 dtk.

**Why:** Pindah tab terasa memuat ulang seluruh halaman (nav + profil ikut berkedip) dan loading awal lambat.

**How to apply:** Halaman berbingkai baru: tambahkan ke `isFramed`, kembalikan fragment dengan kelas penempatan grid di atas (jangan bungkus dengan grid sendiri / jangan render nav-profil lagi), dan buat `loading.tsx` dengan penempatan yang sama.
