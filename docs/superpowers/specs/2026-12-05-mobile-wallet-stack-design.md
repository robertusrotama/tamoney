---
title: Mobile Wallet Stack & Draggable History Sheet
date: 2026-12-05
status: draft
---

# Mobile Wallet Stack & Draggable History Sheet

## Intent & Why
Pada tampilan HP (`< 768px`), halaman `/dompet` (dan `/investasi`) saat ini menampilkan strip kartu mini horizontal lalu langsung menampilkan kartu penuh beserta riwayat transaksi di bawahnya. Pengguna ingin pengalaman seperti Apple Wallet: tampilan default di HP hanya berupa tumpukan kartu vertikal penuh lebar dengan animasi reveal dari bawah ke atas dan scroll yang halus menggunakan GSAP, lalu saat kartu diklik barulah riwayat transaksi muncul dari bawah sebagai sheet yang bisa diseret ke atas hingga full history.

## Goals, Non-Goals, and Anti-Goals
- **Goals:**
  - Tampilan default di HP (`< 768px`): hanya `ProfileAccordion`, `MobileTabs` (`Saving | Credits | Other` di `/dompet`; `Portofolio | Investasi | Insight` di `/investasi`), tumpukan kartu vertikal `WalletFace`, dan bar dompet diarsipkan (jika ada).
  - Animasi GSAP di stack HP:
    1. Reveal kartu dari bawah ke atas (`y` + `opacity` stagger) saat halaman/tab tampil.
    2. Animasi scroll vertikal yang halus (`gsap` + `ScrollTrigger` / `quickTo`) saat pengguna menggulir daftar kartu.
  - Saat kartu diklik di HP: muncul overlay penuh (`z-50`, di atas `TabBar`) yang menampilkan kartu terpilih (`FlipCard`, bisa ditap untuk balik kartu) beserta tombol `Tutup`, `Ubah`, dan `Hapus` di bagian atas, sementara **sheet riwayat transaksi** muncul dari bawah pada posisi awal setengah layar (*peek/half-sheet*) dan bisa diseret ke atas dengan `gsap/Draggable` untuk **full history** (atau diseret ke bawah untuk menutup).
  - Fitur yang sudah ada tetap bekerja: tahan & seret untuk mengubah urutan dompet (`SortableCard` `axis="y"`), tombol `+` di `TabBar` (`AddWalletButton`), `Portfolio` untuk dompet `stock`, tap `TxCard` untuk buka struk (`TxReceipt`), `InvestInsight` di tab `Insight`, dan preferensi `prefers-reduced-motion`.
- **Non-Goals:**
  - Tidak mengubah layout atau interaksi desktop (`md:` ≥ 768px).
  - Tidak menggabungkan tab `Saving / Credits / Other` menjadi satu stack.
- **Anti-Goals:**
  - Konflik gestur antara seret sheet ke atas/bawah dengan scroll isi daftar transaksi di dalam sheet.
  - Konflik z-index antara `TabBar`/`+` FAB (`z-40`) dengan sheet atau dialog `Hapus`/`TxReceipt`.

## Constraints
- **Stack & aturan proyek:** Next.js App Router, Tailwind v4 token semantik (`bg-card`, `bg-inset`, `text-on-surface`, dll.), Bahasa Indonesia di seluruh teks UI, tidak mengubah desktop.
- **Library animasi:** Menambah dependensi `gsap` (termasuk `ScrollTrigger` dan `Draggable`, yang berada dalam paket `gsap` standar) khusus untuk interaksi stack & sheet dompet HP sesuai permintaan eksplisit pengguna.
- **SSR & Hydration:** `useMedia("(max-width: 767px)")` mengembalikan `false` saat SSR; komponen HP hanya diaktifkan saat `phone === true` sehingga tidak merusak hidrasi desktop.

## Approaches Considered
1. **Pendekatan 1 (Dipilih): Komponen khusus HP (`MobileWalletStack` + `MobileWalletSheet`) + `gsap` & `Draggable`**
   - Memisahkan UI tumpukan vertikal & overlay sheet HP ke komponen tersendiri yang dipanggil dari `DompetView` saat `phone === true`.
   - Overlay memakai portal `z-50` di atas `TabBar` (`z-40`), sehingga `<dialog>` bawaan (`Hapus`, `TxReceipt`) tetap berada di top layer paling atas.
   - Trade-off: menambah paket `gsap` dan 2 file komponen baru, tetapi layout desktop `DompetView` tetap bersih dan gestur GSAP `Draggable` 2-detent berjalan mulus tanpa bentrok CSS `md:overflow-y-auto`.
2. **Pendekatan 2 (Ditolak): Satu DOM bersama di `DompetView` dengan kelas CSS responsif**
   - Mencampur layout desktop `h-dvh` dengan `ScrollTrigger` dan sheet drag 2-detent di markup yang sama membuat kondisional CSS rumit dan rentan bentrok scroll.

## Architecture & Interaction Details (What Gets Built)
1. **Dependensi:** Tambah `gsap` ke `package.json`.
2. **`components/wallets/MobileWalletStack.tsx`:**
   - Menerima `list`, `networks`, `onPick`, `onMove`, `onDrop`, serta state kosong (`EmptyState`) & tab `insight`.
   - Kartu bertumpuk vertikal ukuran penuh (`WalletFace`, tinggi `CARD_H = 207px`, overlap vertikal ~`72px` agar logo + nama + pil saldo tiap kartu terlihat jelas, dan kartu paling bawah terlihat penuh).
   - Membungkus tiap kartu dengan `SortableCard` (`axis="y"`, tahan 350ms untuk atur ulang urutan).
   - **GSAP Reveal:** Saat `tab` atau daftar mount, `gsap.context()` menjalankan animasi dari bawah ke atas (`y: 56 -> 0`, `opacity: 0 -> 1`, `scale: 0.96 -> 1`, `stagger: 0.045`, `ease: "power3.out"`). Menghormati `prefers-reduced-motion` (langsung tampil tanpa transform).
   - **GSAP Smooth Scroll:** Memasang `ScrollTrigger` / listener scroll dengan `gsap.quickTo` pada kartu-kartu di tumpukan sehingga saat halaman di-scroll ke atas/bawah, setiap kartu bereaksi halus (sedikit pergeseran `y` & `scale` progresif sesuai posisi di viewport) dengan tetap mempertahankan tata letak yang stabil untuk tap dan drag-reorder.
3. **`components/wallets/MobileWalletSheet.tsx`:**
   - Dirender via `createPortal(..., document.body)` dalam wadah `fixed inset-0 z-50` saat ada kartu yang dipilih di HP.
   - Backdrop gelap (`bg-black/65`) dengan fade in/out via GSAP; ketuk backdrop atau tombol `×` menutup sheet.
   - **Area kartu atas (sticky di belakang sheet):**
     - Bar aksi atas: tombol `Tutup` (`×`) di kiri, tombol `Ubah` & `Hapus` di kanan.
     - `FlipCard` penuh untuk `current` (bisa ditap untuk balik kartu dan menampilkan detail terdekripsi `WalletBack`, plus `FormError` dan teks petunjuk `"Ketuk kartu untuk melihat sisi belakang"`).
     - Saat mode `editing === true`, menampilkan `WalletForm` di dalam sheet penuh agar nyaman diisi di HP.
   - **Sheet riwayat dari bawah (`gsap/Draggable`):**
     - Muncul dari bawah (`y: viewportH -> halfY`) dengan animasi GSAP `power3.out`.
     - **2 posisi snap (detent):**
       - `halfY` (~52% dari atas viewport, menampakkan kartu di atas + awal riwayat di bawah).
       - `fullY` (~8% dari atas viewport / `env(safe-area-inset-top)`, full history).
     - Drag dari **area header/grab handle** (`touch-action: none`) menggunakan `Draggable.create(..., { type: "y", bounds: { minY: fullY, maxY: window.innerHeight } })`:
       - Tarik/flick ke atas melewati ambang batas → snap ke `fullY` (full history).
       - Tarik/flick ke bawah dari `fullY` → snap ke `halfY`.
       - Tarik/flick ke bawah dari `halfY` → tutup sheet (`onClose()`).
       - Saat user scroll daftar transaksi di dalam sheet (`scrollTop > 0`), scroll internal berjalan normal; drag sheet hanya aktif dari grab handle/header atau saat `scrollTop === 0` dan menarik ke bawah/atas sesuai arah.
     - Isi sheet: handle bar, judul nama dompet + saldo ringkas, `Portfolio` (jika `type === "stock"`), daftar transaksi `mine` dikelompokkan per hari (`TxCard` dengan `onOpen={() => receipt.open(x)}`), dan tautan `"Lihat semua"` (`/?dompet=${current.id}`).
4. **`components/wallets/DompetView.tsx`:**
   - Pada `phone === true`:
     - Saat `pick === null` (default), tidak merender kartu detail + riwayat di bawah stack; hanya `MobileTabs`, `MobileWalletStack` (atau `InvestInsight` jika `insightTab`), `AddWalletButton`, dan bar `archivedHere`.
     - Saat `pick !== null` (kartu diklik), membuka `MobileWalletSheet` untuk kartu yang dipilih, dan menutupnya akan mengembalikan `pick` ke `null`.
   - Pada desktop (`phone === false`), perilaku dan JSX tetap seperti sebelumnya.

## Testing & Verification Plan
- Jalankan unit test yang ada (`npm test`) dan tambah unit test murni untuk helper perhitungan posisi snap/detent sheet (`halfY`, `fullY`, logika keputusan snap berdasarkan posisi & velocity).
- Jalankan `npm run build` dan `npm run lint` untuk memastikan TypeScript, bundling GSAP, dan ESLint lolos tanpa error.
- Verifikasi visual & interaksi di browser mobile viewport (390×844) jika memungkinkan, serta dokumentasikan keputusan di `docs/knowledge/memory/`.
