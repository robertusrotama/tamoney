---
title: goals-kartu-foto-unsplash
tags: [tamoney, memory, goals, design]
type: decision
updated: 2026-11-30
---

Halaman Rencana → Goals tidak lagi menampilkan kartu ringkasan "Total terkumpul". Daftar goal di kolom kiri tampil sebagai kartu foto penuh (`GoalPhotoCard`) dengan pil status di kanan atas dan bagian bawah blur progresif + gradien gelap; saat diklik, hero detail di kolom kanan (`GoalCard`) memakai foto Unsplash yang sama dengan transisi blur di bawah, dilanjutkan kartu statistik ringkas dan riwayat setoran. Foto diambil asli dari Unsplash (bukan AI-generated) via `/api/unsplash` memakai `UNSPLASH_ACCESS_KEY` di server dan disimpan di `goals.cover_url`.

**Why:** Pengguna ingin halaman Goals terasa lebih visual dan motivasional seperti kartu destinasi, dengan foto nyata dari Unsplash yang sesuai tujuan masing-masing (2026-11-30).

**How to apply:** `lib/unsplash.ts`, `app/api/unsplash/route.ts`, kolom `goals.cover_url` (check `https://images.unsplash.com/%`), `components/goals/GoalForm.tsx` (pencarian foto), `components/goals/GoalList.tsx`, dan `components/plan/RencanaView.tsx`. Goal baru tanpa foto manual otomatis memilih hasil teratas Unsplash di `saveGoal`; goal lama yang `cover_url`-nya null mengambil foto fallback sekali di client dan di-cache. Pastikan `UNSPLASH_ACCESS_KEY` juga diset di environment Vercel untuk production. Lihat [[goals-via-transfers]], [[design-system]].
