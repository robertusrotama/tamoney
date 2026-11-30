# Redesign Konfirmasi Catat Transaksi — Struk Tercetak (Receipt Print)

**Tanggal:** 2026-11-30  
**Ukuran kerja:** Perubahan kecil–menengah (UI & animasi alur Catat, tanpa perubahan database/backend)

## Tujuan & Latar Belakang

Mengganti layar sukses Catat Transaksi (`SavedScreen`) yang sebelumnya berupa overlay full-screen biru + animasi Lottie celengan menari, serta mengganti loading spinner saat klik **Simpan**, menjadi pengalaman **struk/receipt yang tercetak keluar dari bawah ke atas**—terinspirasi desain struk kasir modern dengan lekukan tiket, rincian rapi, blok total, dan barcode dekoratif.

Di tampilan desktop (PC), tampilan cetak & struk tidak lagi menutupi seluruh layar (`fixed inset-0`), melainkan hidup rapi di dalam **panel kiri Catat Transaksi** (`CatatFlip`) pada halaman Riwayat (dan di dalam dialog Catat saat dibuka dari halaman lain).

## Goals, Non-Goals, Anti-Goals

- **Goals:**
  - Tampilan struk transaksi modern mengikuti tema terang/gelap TaMoney (`bg-card` di atas latar `bg-surface` / kanvas printer).
  - Animasi mencetak keluar dari bawah ke atas (`motion/react`, hanya `transform`/`opacity`) dimulai tepat saat submit valid (menggantikan spinner muter) dan selesai mulus saat server mengonfirmasi simpan.
  - Jika simpan gagal, struk mundur kembali ke form tanpa menghilangkan data yang sudah diisi pengguna, dan pesan error tampil jelas.
  - Di PC halaman Riwayat, proses cetak + hasil struk tetap di dalam kartu kiri (`CatatFlip`), sementara tombol di bawahnya (`CatatButton`) berubah dari **Simpan** → **Mencetak…** → **Tambah lagi** + **Tutup**.
  - Di dialog desktop halaman lain dan di layar penuh HP (`Dialog fullMobile`), struk tercetak di dalam kontainer Catat dengan tombol **Tambah lagi** + **Tutup** di bagian bawah.
- **Non-Goals:**
  - Tidak mengubah alur edit transaksi (`TxActions` → `TxForm` langsung) — edit tetap menyimpan dan menutup dialog seperti biasa.
  - Tidak membuat QR code / fitur cetak fisik / ekspor gambar struk / promo.
  - Tidak mengubah `PiggyLoader` pada layar loading awal (`LoadingScreen`) atau scan foto struk (`CatatFlow` langkah foto).
- **Anti-Goals:**
  - Tidak ada portal full-screen (`fixed inset-0`) yang menutup seluruh halaman PC saat konfirmasi sukses.
  - Tidak ada kehilangan input pengguna saat server mengembalikan error.
  - Tidak memakai CSS transition/animation manual untuk gerakan struk (wajib `motion/react` dan patuh `useReducedMotion`).

## Pendekatan (Approaches)

1. **Opsi A (Dipilih) — Struk inline di `CatatFlow` + `CatatButton` bawah PC ikut berubah peran**
   - `CatatFlow` merender area cetak/struk secara inline di dalam kontainernya (bukan portal full-screen).
   - Di PC Riwayat (`CatatFlip`), seluruh tinggi kartu kiri didedikasikan untuk area cetak + struk; `CatatButton` tepat di bawah kartu berubah dari **Simpan** → **Mencetak…** (disabled) → **Tambah lagi** + **Tutup**.
   - Di dialog desktop halaman lain dan di HP, tombol **Tambah lagi** + **Tutup** berada di footer dalam `CatatFlow`.
   - *Alasan dipilih:* Tinggi panel kiri PC (`h-dvh`) dimanfaatkan penuh untuk struk tanpa menyisakan ruang kosong atau tombol Simpan nonaktif di bawah kartu.

2. **Opsi B (Ditolak) — Tombol aksi selalu di dalam panel kartu, tombol bawah disembunyikan/nonaktif**
   - Perubahan ke `QuickAdd` lebih sedikit, tetapi mempersempit tinggi struk di panel kiri PC dan meninggalkan slot tombol bawah menganggur.

## Desain yang Disepakati

### 1. Anatomi Struk (`SavedScreen` / komponen struk)
Mengikuti token tema terang/gelap di `docs/knowledge/design-system.md`:
- **Latar belakang slot printer:** `bg-surface` (kanvas abu di light mode, hitam di dark mode) dengan `overflow-hidden` di tepi bawah dan garis celah printer halus di dasar agar kertas struk terlihat keluar dari celah tersebut.
- **Kertas struk:** kartu `bg-card text-on-surface rounded-[20px]` (mengikuti tabel radius design system).
  - **Header struk:** kiri = logo TaMoney (`/icons/logo.png`, 24px) + label `TaMoney` (semibold); kanan = kode struk ringkas (mis. `#TM-XXXX` deterministik dari timestamp/nominal) + tanggal & jam `Asia/Jakarta` (`DD.MM.YY HH:mm`).
  - **Judul status:** saat `printing` menampilkan status mencetak (`Mencetak struk…`); saat `done` menampilkan judul tegas (`Transaksi tercatat!`) + subjudul singkat sesuai jenis (`Pengeluaran masuk Riwayat`, `Pemasukan masuk Riwayat`, atau `Transfer antar dompet tercatat`).
  - **Perforasi tiket:** lekukan setengah lingkaran di sisi kiri & kanan kertas (warna `bg-surface` sehingga menyatu dengan latar) dihubungkan garis putus-putus horizontal (`border-dashed border-outline`).
  - **Rincian transaksi:**
    - Pengeluaran / Pemasukan: Kategori (dengan ikon/tint kecil), Dompet (dengan `BankLogo`/ikon), Catatan (jika ada), Tanggal, Lampiran (jika ada), Reimburse (jika ada).
    - Transfer: blok ringkas Dari → Ke (dua dompet dengan `BankLogo`/ikon + panah), Catatan (jika ada), Tanggal.
  - **Kotak ringkasan Total:** kartu dalam `bg-inset rounded-[14px] p-4` berisi baris **Total** + nominal besar `Money` (`tabular-nums`, bold, warna `text-positive` untuk pemasukan dan `text-on-surface` untuk pengeluaran/transfer), plus baris metadata kecil di bawahnya (`Jenis`, serta `Waktu` WIB).
  - **Barcode dekoratif:** SVG barcode vertikal deterministik (`currentColor` / `text-on-surface/80`) + kode struk kecil (`tabular-nums`) di bagian bawah struk.

### 2. Alur & Animasi Printing (Bawah → Atas)
State di `CatatFlow`: `phase: "idle" | "printing" | "done"`, plus `preview: Saved | null`.
- **Saat submit valid (`onSaving(draft)` dari `TxForm` / `TransferForm`):**
  - Form tetap terpasang di DOM (disembunyikan lewat `hidden` / di belakang layar struk) agar state input dan pesan `FormError` terjaga jika server gagal.
  - `CatatFlow` masuk `phase = "printing"` dan menampilkan panggung printer.
  - Kertas struk mulai muncul dari bawah (`y: "100%"`) merangkak ke atas secara bertahap (beberapa langkah feed halus seperti thermal printer berhenti sejenak di ~45%–55% sambil menunggu respons server, tanpa spinner muter).
  - Di mobile (`SlideToSave`), tidak lagi menampilkan spinner `progress_activity` saat `pending` (karena layar sudah berpindah ke animasi printing).
- **Saat server sukses (`onDone(saved)`):**
  - `phase` berpindah ke `"done"`: kertas struk menyelesaikan dorongan ke posisi penuh (`y: 0%`) dengan spring lembut, celah printer meredup, status berubah ke `Transaksi tercatat!`, dan tombol aksi muncul.
- **Saat server gagal (`state.error`):**
  - `TxForm` / `TransferForm` memanggil `onSaving(null)` → `CatatFlow` kembali ke `phase = "idle"` dan menampilkan form beserta pesan error seperti biasa.
- **Reduce Motion (`useReducedMotion`):** animasi gerak vertikal dimatikan, hanya fade halus.

### 3. Penempatan per Layar
- **PC — Halaman Riwayat (`CatatFlip`):**
  - Sisi belakang `FlipPanel` punya latar `bg-surface` saat mode cetak/struk (atau area kontennya menampung panggung printer penuh setinggi panel tanpa padding bawah agar kertas muncul langsung dari bibir bawah panel).
  - `QuickAdd` menerima state fase cetak (`"idle" | "printing" | "done"`) dan callback `again` dari `CatatFlow` sehingga `CatatButton` di bawah panel berubah:
    - `idle`: tombol **Simpan** (`form="catat-form"`).
    - `printing`: tombol nonaktif **Mencetak…** (tanpa spinner).
    - `done`: dua tombol dalam satu baris — **Tutup** (sekunder `bg-card` / tonal) + **Tambah lagi** (utama `bg-primary`).
- **PC — Halaman lain (`Dialog`):**
  - Struk & animasi cetak tampil di dalam dialog (tidak full screen), dengan tombol **Tambah lagi** + **Tutup** di bawah struk.
- **HP (`Dialog fullMobile`):**
  - Struk & animasi cetak mengisi penuh layar dialog HP, dengan tombol **Tambah lagi** + **Tutup** di bagian bawah (mengikuti safe-area).

## Diserahkan ke Implementasi

- Kurva timing/keyframe pasti untuk gerakan feed printer agar terasa nyata tapi tetap responsif (< 0.8 dtk saat respons server cepat).
- Generator pola batang barcode SVG deterministik + unit test kecil untuk helper kode/pola struk.
- Pembaruan kamus terjemahan `lib/i18n-en.ts` untuk string baru dan pembaruan catatan memory `docs/knowledge/memory/loading-lottie.md`.
