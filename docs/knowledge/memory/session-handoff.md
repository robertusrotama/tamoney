---
title: session-handoff
tags: [tamoney, memory, handoff]
type: handoff
updated: 2026-10-31
---

# Handoff — read this first in a new session

Ringkasan sesi panjang pembangunan TaMoney (Fase 1+2 → budget, tagihan, goals, dompet, UI → i18n, scan struk, rekap, maskot 3D). Detail teknis ada di [[architecture]], [[database]], [[screens]], [[design-system]], [[prd]].

## Cara kerja yang user mau
- **Bahasa obrolan:** Indonesia santai; jawab singkat. User suka mode hemat token → skill **caveman** bila diminta ("caveman mode").
- **Saat pakai Opus:** langsung kerjakan perubahan, lalu tes fungsional fitur yang diminta saja (tidak perlu verifikasi/tes mendalam tiap prompt kecuali diminta).
- **Skills:** Ponytail (perubahan terkecil), apple-design, superpowers (fitur besar), supabase (migrasi via MCP project `lunelnmwgcccapnjolht`). Skill pack `charlie947/motion-graphics-skills` terpasang di `~/.agents/skills` (video/motion; dipakai prinsip `milestone-reveal` + `animated-chart` untuk Rekap).
- **Alur:** fitur → bangun → cek di browser (build produksi lokal: `npm run build` lalu preview `tamoney-prod` port 3005; dev server 3000 milik user sering lambat hydrate setelah banyak edit) → commit per langkah. Akun uji `smoke@tamoney.test` (password di `.env.local`).
- **Deploy hanya kalau user bilang "deploy"** (`npx --yes vercel@latest deploy --prod --yes`). Push GitHub hanya kalau diminta. Jangan login ke akun produksi user.
- **Migrasi DB** ke DB bersama (prod), aditif. `apply_migration` lewat MCP sering ditolak classifier → minta user setujui ("Ya, jalankan") lalu ulangi.
- Commit diakhiri `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; prettier `--print-width 160`. Jangan pakai `| head` pada `npm run build` (bisa memotong build) — tulis ke file log.

## Preferensi desain
- Apple / iOS look, Liquid Glass (semua `.glass` frosted, blur 28px; Dialog frosted default), Bahasa Indonesia + English, rupiah utuh, zona WIB.
- **Animasi pakai `motion/react`**, spring tanpa bounce berlebih; transisi harus mulus (jangan animasi tinggi ganda — Dialog tidak pakai `layout`, isi pakai `AutoHeight`).
- Semua kontrol custom (Picker, DateField, Popover, Check, PillTabs, Segmented, Dialog, useConfirm, AmountInput, InfoTip). Ikon: **Feather** (`react-feather`) lewat `components/ui/Icon.tsx` (peta nama Material → Feather, termasuk ikon dari DB).
- Logo: **kucing emas (lucky cat)** — PNG di `public/icons/` (32, apple-180, 192, 512, maskable-512, logo.png).
- Tombol Catat: + berubah jadi × abu-abu, pil **Pakai foto** / **Isi manual** pop di bawah (web) / di atas (HP).
- Loading awal: `LoadingLines` (spinner + baris lucu, tinggi daftar dikunci 3 baris); Warmup menahan loading sampai semua menu ter-prefetch (min 2,5 s, maks 15 s; tidak di `/rekap`), `staleTimes.dynamic` 30 menit.

## Fitur yang sudah live (tamoney.vercel.app)
Auth, Ringkasan, Budget (gajian, pos %), Rencana (Goals, Tagihan), Dompet (glass pocket, kartu terenkripsi), Analitik, Pengaturan, Pintasan Siri, PWA, Tagih ke teman, plus:
- **i18n ID/EN** (pemilih bahasa di Pengaturan → Tampilan; tanggal ikut locale). Sisa teks ID: `BillForm`, dialog `BillList`/`GoalList`/`PayBill`, nama warna avatar.
- **Notifikasi bisa dihapus** (X di kiri + "Hapus semua"), tersimpan di tabel `notification_dismissals`.
- **Logout pakai konfirmasi.**
- **Dompet default** di Pengaturan → Transaksi (`profiles.default_wallet_id`); form Catat/transfer memakainya.
- Transfer punya tombol cepat +50rb/+100rb/+1jt; pemasukan/pengeluaran tanpa tombol cepat.
- **Scan struk tanpa AI:** Catat → Pakai foto (OCR Tesseract.js di browser) atau Shortcut iPhone (Live Text → URL Encode → buka `https://tamoney.vercel.app/#struk=<teks>`, langsung deteksi). Parser `lib/receipt-text.ts` (total paling bawah, OCR per kolom, label EN/ID, dompet dari nama bank/app) + kategori Naive Bayes dari riwayat (`lib/categorize.ts`). Server action `lib/actions/receipt.ts`. Fitur AI Gateway sempat dibuat lalu di-rollback (butuh kartu kredit).
- **Rekap bulanan ala Spotify Wrapped** di `/rekap?bulan=YYYY-MM` (`lib/wrapped.ts`, `components/wrapped/*`): slide dengan motion (batang tumbuh, angka dari partikel, perbandingan bulan lalu), kucing 3D di pembuka/penutup; selalu refresh data saat dibuka. Kartu Rekap di Ringkasan + tombol di Analitik.
- **Maskot kucing 3D** (`components/pet/LuckyCat3D.tsx`, `CatPet.tsx`): three.js/R3F, dibentuk metaball (marching cubes), emas + aksen merah, tanpa kacamata; diam melambai & ikut kursor; dicolek → gepeng, bisep memompa, koin, balon ucapan (portal ke body); 5× colek → marah (alis, cemberut, pipi merah). Ada di kartu Rekap Ringkasan.

## Perubahan terakhir (31 Okt 2026)
- Commit terakhir `640fb50` (Rekap motion + 3D) — **sudah di-deploy**. Branch `feat/fase-1-2`; commit sejak `98c9352` **belum di-push** ke GitHub.
- Hydration fixes: `app/(app)/template.tsx` tidak menganimasi saat hydration (pakai `useSyncExternalStore`), koordinat spinner dibulatkan.

## Auto-catat email bank (4 Nov 2026, belum di-push/deploy)
- Dibangun di branch `feat/fase-1-2` (spec + rencana di `docs/superpowers/`, catatan [[bank-email-autocatat]]). Migrasi `bank_inbox` dan `bank_inbox_fixes` **sudah diterapkan** ke DB bersama; kode belum di-deploy.
- Baru parser **BRImo QRIS Bayar** (`lib/bank-email/bri.ts`). Belum ada: BCA, Mandiri/BNI, e-wallet, format BRI lain — butuh contoh email asli (fixture disensor di `lib/bank-email/fixtures/`).
- Belum dicoba end-to-end dengan token asli di browser/iPhone. Minor ditunda: POST email sama bersamaan → 500; tanggal tak valid → 500; `bank_inbox_save` tak cek kind kategori; dompet terarsip bisa terpilih di inbox UI.
- `lib/i18n.test.ts` gagal ('Buat goal atau tagihan') karena edit user yang belum di-commit, bukan dari fitur ini.

## Redesain nav (4 Nov 2026, belum di-push/deploy)
- Tiga menu + `+` terpisah, Budget jadi tab Rencana, Ringkasan+Analitik digabung di `/` — lihat [[nav-tiga-menu]]. Tampilan akhir (bar bawah, posisi `+`, heatmap kecil) belum diperiksa di layar.
- Liquid glass quick-liquid **Tahap 1 terpasang** (pil/kluster header, tab bar HP, segmen, kartu auth; Chromium saja, Safari tetap `.glass`) — lihat [[liquid-glass-quick-liquid]]. Tahap 2a (Dialog/modal) juga terpasang; belum: popover/HeaderPanel/Picker, kantong dompet, sidebar. Jika dev server user di :3000 menyajikan CSS/JS basi, restart (cache `.next/dev` ikut terhapus saat sesi ini).

## Dompet Saving/Loan/Other (4 Nov 2026, belum di-push/deploy)
- Tiga tab, Pay Later, Limit di kartu kredit, Loan di luar saldo total — lihat [[dompet-saving-loan-other]]. Migrasi `wallet_type_paylater` dan `wallet_credit_limit` sudah diterapkan ke DB bersama. Tampilan belum diperiksa di layar.

## Belum selesai / catatan
- Cek di production: slide "Dibanding bulan lalu" Rekap belum pernah terlihat (akun uji tanpa data bulan lalu); tampilan loading deteksi struk.
- Kalung merah kucing 3D masih tertutup dagu dari sudut kamera.
- Minor dari review (ditunda): `record_salary` paralel bisa dobel income; edit goal men-stamp ulang `achieved_at`; tagihan terlambat bulan lalu tak masuk "tersisa bulan ini"; urutan tanggal gaji tidak divalidasi; query transfer goal tanpa paging; `deleteSalary` tidak atomik; edit transfer goal lewat form transfer biasa melewati cek dompet goal.
- Ide berikutnya yang pernah dibahas: push notif PWA, import mutasi bank CSV, export laporan PDF/CSV.
