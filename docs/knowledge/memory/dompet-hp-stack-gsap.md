---
title: Tumpukan kartu Dompet HP dan sheet riwayat GSAP
tags: [dompet, mobile, desain, motion, gsap]
type: decision
updated: 2026-12-06
---

Pada viewport HP (`< 768px`), `/dompet` dan `/investasi` (`components/wallets/DompetView.tsx`) tidak lagi menampilkan strip kartu mini horizontal beserta detail+riwayat langsung di bawahnya. Tampilan default HP hanya menampilkan tab kelompok (`Saving | Credits | Other`, atau tab `/investasi`), tumpukan kartu vertikal ukuran penuh (`components/wallets/MobileWalletStack.tsx`), serta bar dompet diarsipkan.

- **Animasi stack HP (GSAP):** reveal dari bawah ke atas (`y` + `opacity` + `scale` stagger) saat masuk/pindah tab dan efek scroll halus memakai `gsap` + `ScrollTrigger` (`quickTo`), tetap mempertahankan tahan-lalu-seret vertikal (`SortableCard`).
- **Saat kartu diklik:** kartu terpilih **tetap berada di dalam stack yang sama dengan urutan kartu yang sama** (tidak membuat pop-up kartu duplikat): kartu di belakangnya mengintip rapi di tepi atas agar tetap bisa diklik untuk berpindah dompet, kartu di depannya turun tersembunyi di belakang sheet, dan kartu terpilih menjadi `FlipCard` interaktif di tempat.
- **Sheet riwayat (`components/wallets/MobileWalletSheet.tsx`):** sheet `z-30` (di bawah `TabBar` `z-40`, di atas stack `z-20`) muncul dari bawah dengan `gsap/Draggable` 2-detent (`half` ↔ `full` history, serta seret ke bawah untuk menutup; logika snap di `lib/wallet-sheet.ts`). Saat mengetuk kartu belakang lain, sheet **tetap terbuka di posisinya tanpa animasi ulang atau reload**.
- **Desktop (`>= 768px`):** tata letak 2 kolom ([[redesign-kartu-bertumpuk]]) tidak berubah.

**Why:** Pengguna menginginkan pengalaman dompet HP seperti Apple Wallet — kartu yang dipilih tetap di stack aslinya tanpa pop-up kartu terpisah, dan berpindah kartu belakang tidak me-reload sheet riwayat.

**How to apply:** Perubahan interaksi kartu/sheet HP di `/dompet` dan `/investasi` cukup dilakukan di `MobileWalletStack.tsx`, `MobileWalletSheet.tsx`, dan `lib/wallet-sheet.ts` tanpa menyentuh cabang desktop `DompetView.tsx`.
