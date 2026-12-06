---
title: Tumpukan kartu Dompet HP dan sheet riwayat GSAP
tags: [dompet, mobile, desain, motion, gsap]
type: decision
updated: 2026-12-06
---

Pada viewport HP (`< 768px`), `/dompet` dan `/investasi` (`components/wallets/DompetView.tsx`) tidak lagi menampilkan strip kartu mini horizontal beserta detail+riwayat langsung di bawahnya. Tampilan default HP hanya menampilkan tab kelompok (`Saving | Credits | Other`, atau tab `/investasi`), tumpukan kartu vertikal ukuran penuh (`components/wallets/MobileWalletStack.tsx`), serta bar dompet diarsipkan.

- **Animasi stack HP (GSAP):** reveal dari bawah ke atas (`y` + `opacity` + `scale` stagger) saat masuk/pindah tab dan efek scroll halus memakai `gsap` + `ScrollTrigger` (`quickTo`), tetap mempertahankan tahan-lalu-seret vertikal (`SortableCard`).
- **Saat kartu diklik (`components/wallets/MobileWalletSheet.tsx`):** membuka overlay `z-50` (di atas `TabBar` `z-40`, di bawah `<dialog>` `TxReceipt` dan konfirmasi `Hapus`), menampilkan `FlipCard` + tombol `Tutup`, `Ubah`, `Hapus` di bagian atas dan sheet riwayat transaksi dari bawah dengan `gsap/Draggable` 2-detent (`half` ↔ `full` history, serta seret ke bawah untuk menutup; logika snap di `lib/wallet-sheet.ts`).
- **Desktop (`>= 768px`):** tata letak 2 kolom ([[redesign-kartu-bertumpuk]]) tidak berubah.

**Why:** Pengguna menginginkan pengalaman dompet HP seperti Apple Wallet — fokus ke tumpukan kartu terlebih dahulu dengan animasi GSAP yang mulus, lalu riwayat muncul sebagai sheet yang bisa ditarik ke full screen saat kartu diklik, sambil tetap mempertahankan tab `Saving / Credits / Other`.

**How to apply:** Perubahan interaksi kartu/sheet HP di `/dompet` dan `/investasi` cukup dilakukan di `MobileWalletStack.tsx`, `MobileWalletSheet.tsx`, dan `lib/wallet-sheet.ts` tanpa menyentuh cabang desktop `DompetView.tsx`.
