# Redesain navigasi dan halaman Analitik gabungan

Tanggal: 2026-11-04 · Status: menunggu review

## Tujuan
Menyederhanakan app menjadi tiga menu (**Analitik · Rencana · Dompet**), memindahkan Budget ke dalam Rencana, dan menggabungkan Ringkasan dengan Analitik menjadi satu halaman yang berpusat pada heatmap, pencarian, dan riwayat.

## Keputusan pengguna
- Bottom bar (HP), kiri ke kanan: Analitik, Rencana, Dompet. Tombol + bulat **terpisah di kanan** bar.
- Rencana punya 3 sub-menu: **Budget, Goals, Tagihan**. Menu Budget di nav utama dihapus.
- Halaman gabungan (isi, atas ke bawah): judul Analitik + tombol donut kecil di sampingnya (membuka kategori), heatmap (diperkecil lagi), cari dan filter, kartu Pengeluaran | Pemasukan, Riwayat, Rekap di paling bawah.
- Dihapus: tanggal dan ucapan, "Pengeluaran hari ini", kartu Surplus, tombol Rekap di kanan atas, kartu rencana (PlanCards), daftar "Hari Ini", dan Catat Cepat di sisi kanan desktop.
- Alamat: halaman gabungan di `/`; sidebar desktop memakai 3 menu yang sama.

## Asumsi yang kutambahkan (mohon dikoreksi)
- Tombol donut membuka **dialog** berisi donut dan daftar kategori; tiap baris tetap menuju `/analitik/kategori/[id]`.
- Tab bawaan Rencana adalah **Budget**.
- Kartu "Buat dompet pertama" tetap tampil di halaman gabungan bila pengguna belum punya dompet.
- Kartu Pengeluaran | Pemasukan mempertahankan perbandingan "vs periode sebelumnya".

## Navigasi
- `ITEMS` di `components/shell/Nav.tsx` menjadi tiga: `/` (Analitik, ikon `bar_chart`), `/rencana` (Rencana, `flag`), `/dompet` (Dompet, `account_balance_wallet`). Sidebar desktop dan TabBar membaca daftar yang sama; Pengaturan tetap di bawah sidebar.
- Aktif: Analitik menyala di `/` dan `/analitik/*`; Rencana menyala di `/rencana` dan `/budget/*`; Dompet di `/dompet`.
- **TabBar HP:** pil kaca berisi 3 tab (lensa dan geser tetap, `n = 3`), lebarnya dikurangi ruang untuk tombol +; tombol + bulat 56 px duduk di sebelah kanan pada baris yang sama (`fixed`, `bottom` sama dengan bar). Menu pop "Pakai foto / Isi manual" muncul di atas tombol +.
- `components/shell/QuickAdd.tsx`: posisi tombol + HP berubah seperti di atas. Perilaku "tekan tombol tambah milik halaman" (`[data-add]`) tetap, tetapi sekarang berlaku di `/rencana` untuk ketiga tab: label dan aria "Catat gaji" saat tab Budget, "Buat goal atau tagihan" saat Goals/Tagihan. Tab aktif dibaca dari `?tab=` lewat `useSearchParams` (PlanTabs memperbarui URL dengan `history.replaceState`, yang disinkronkan Next ke `useSearchParams`). Toolbar desktop mengikuti aturan yang sama.
- `components/shell/PrefetchMenus.tsx`: `MENU_ROUTES = ["/", "/rencana", "/dompet", "/pengaturan"]`.

## Rute
- `/analitik` → redirect ke `/` dengan seluruh query string terbawa (`p`, `d`, `dari`, `sampai`, `q`, `kategori`, `dompet`, `jenis`, `urut`, `arah`).
- `/budget` → redirect ke `/rencana?tab=budget`, query lain (mis. `periode`) terbawa.
- Tetap: `/analitik/kategori/[id]`, `/budget/[pos]`.
- Tautan internal yang menunjuk rute lama diperbarui langsung: `lib/notifications.ts` (`/budget`, `/analitik`), `components/wallets/WalletCard.tsx` (`/analitik?dompet=`), `components/analytics/CategoryView.tsx` (kembali ke `/analitik?…`), `components/budget/SalaryForm.tsx` (`router.push("/budget")`), `components/budget/PosRow.tsx` (`/budget?periode=`), `app/(app)/budget/[pos]/page.tsx` (tombol kembali), dan `app/manifest.ts` (shortcut Analitik). Redirect tetap ada untuk bookmark lama.

## Rencana (3 tab)
- `components/plan/PlanTabs.tsx`: segmen **Budget | Goals | Tagihan**, nilai `budget|goals|tagihan`, bawaan `budget`, disinkronkan ke `?tab=`; hanya konten tab aktif yang dirender.
- Isi `app/(app)/budget/page.tsx` dipindah ke komponen server `components/budget/BudgetView.tsx` (menerima `searchParams` dan state perencanaan) tanpa mengubah fiturnya: periode gaji, pos, "Catat gaji", periode lain lewat `?periode=`. Tombol "Catat gaji" tersembunyi (`SalaryButton` dengan `data-add`) tetap dirender hanya saat tab Budget aktif, supaya tombol + menemukan tepat satu tombol tambah.
- `app/(app)/rencana/page.tsx` merakit ketiga konten dan meneruskan `searchParams` ke BudgetView. `app/(app)/budget/page.tsx` menjadi redirect.

## Halaman gabungan (`app/(app)/page.tsx`)
Mengganti isi Ringkasan dengan logika `analitik/page.tsx` (periode dari URL, transaksi periode + sebelumnya, data heatmap). Urutan:
1. **Header:** `<h1 class="large-title">Analitik</h1>` + tombol ikon donut kecil yang membuka dialog Kategori. Tidak ada tanggal/ucapan dan tidak ada tombol Rekap.
2. **Heatmap:** ukuran kotak 24 px → 18 px, jarak 3 px, sudut 5 px, label bulan dan hari mengecil sepadan (kolom label hari menyesuaikan tinggi baris).
3. **Cari dan filter** (`FilterBar` + `PeriodBar`, tidak berubah).
4. **Kartu 2 kolom** Pengeluaran | Pemasukan, masing-masing dengan `Delta` vs periode sebelumnya. Kartu Surplus dan "Pengeluaran hari ini" dihapus.
5. **Riwayat** (urut, daftar, paginasi/“tampilkan lebih banyak”) seperti di Analitik sekarang, lebar penuh (tanpa kolom donut di kanan).
6. **Rekap** di paling bawah: `RekapCard` untuk bulan lalu, dengan syarat yang sama seperti sekarang (hanya bila ada dompet).
- Bila belum ada dompet: kartu "Buat dompet pertama" menggantikan seluruh isi (seperti Ringkasan lama).
- `components/analytics/AnalyticsView.tsx`: kolom donut dipisah menjadi `CategoryPanel` (donut + daftar, link ke detail kategori) yang ditampilkan di dalam `Dialog` dari tombol donut. Tidak ada perubahan perhitungan.
- Dihapus dari halaman: `PlanCards`, bagian "Hari Ini", aside Catat Cepat. Berkas `PlanCards.tsx` boleh dihapus bila tidak ada pemakai lain.
- Judul dokumen halaman: "Analitik · TaMoney".

## Layout (`app/(app)/layout.tsx`, `AppShell`)
- Padding bawah `main` pada HP cukup untuk bar + tombol (`pb-32` sudah ada).
- `HeaderPanel` (lonceng, avatar) tidak berubah.

## Pengujian
Vitest untuk logika murni; sisanya diverifikasi dengan build dan, bila memungkinkan, di browser:
- Fungsi pemetaan nav aktif (`isActive`) dipisah ke `components/shell/active.ts` dan diuji: `/` ↔ Analitik, `/analitik/kategori/x` ↔ Analitik, `/budget/pos` ↔ Rencana, `/rencana` ↔ Rencana, `/dompet` ↔ Dompet.
- Fungsi `redirectTarget`/pembentuk URL redirect untuk `/analitik` dan `/budget` diuji: query terbawa, kosong tidak menambah `?`, `periode` terbawa ke `tab=budget`.
- Tes heatmap tetap; ukuran baru tidak mengubah logika.
- `npm test` dan `npm run build` hijau (tes i18n lama yang gagal di luar cakupan sampai edit pengguna di-commit).

## Di luar cakupan
Perubahan isi Goals, Tagihan, Dompet, Pengaturan, rekap penuh (`/rekap`), dan halaman detail kategori maupun pos. Tidak ada migrasi database.

## Risiko
- `app/(app)/budget/page.tsx`, `app/(app)/page.tsx`, `components/shell/QuickAdd.tsx`, dan beberapa file lain punya edit pengguna yang belum di-commit; file-file itu dipindah atau diubah, jadi edit tersebut ikut terbawa ke commit perubahan ini.
- Menggabungkan Budget ke Rencana menambah data yang dimuat di halaman Rencana (periode gaji dan pos). `getPlanningState` sudah dimuat di sana; hanya tampilan periode non-berjalan yang memanggil `loadPeriodView`.
