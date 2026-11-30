# Analitik Sub-Menu: Riwayat (Default) & Dashboard Komprehensif (Anti-Slop)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menambahkan sub-menu **Riwayat** (default) dan **Dashboard** pada menu Analitik (`/`), dengan Dashboard yang komprehensif namun tenang (4 kartu bernapas lega sesuai filter `antislop`, tanpa bento mosaic yang ramai), berbasis 100% data dan aksi nyata yang sudah ada di TaMoney.

**Design Direction & Anti-Slop Dials (`docs/knowledge/design-system.md` + `antislop` during mode):**
- **Dials:** `ENERGY 1 (Calm)` · `RHYTHM 2 (Balanced — 1 kartu hero lebar penuh, 2 kartu seimbang, 1 kartu rencana terpadu)` · `MOTION 1–2 (hanya perpindahan tab spring & tap feedback, nol loop)`.
- **Satu pekerjaan layar Dashboard (C-3):** Menjawab dalam 5 detik: (1) arus kas periode ini & trennya dibanding 6–12 bulan terakhir, (2) kekayaan bersih & sebaran uang saat ini, (3) kategori pengeluaran terbesar, (4) status budget & hal yang perlu ditindak (tagihan/goal/piutang).
- **Alasan keputusan utama (R-31):**
  - *Warna:* Hanya token semantik TaMoney (`positive`, `negative`, `primary`, `warning`, netral `card`/`inset`) agar konsisten terang/gelap dan lulus kontras WCAG AA (R-25, R-29, R-34).
  - *Layout:* 4 kartu (bukan 8 kartu bento kecil) untuk mencegah kebisingan visual dan kartu kosong pada pengguna yang belum mengisi semua fitur rencana (R-05, R-14).
  - *Permukaan:* Kartu datar `rounded-[24px] bg-card` tanpa shadow dan tanpa glassmorphism (R-10, R-12).
  - *Copywriting:* Tanpa em dash (`—`), tanpa emoji dekoratif, tanpa buzzword (R-02, R-04, R-16).

**Tech Stack:** Next.js App Router, React 19, Tailwind CSS v4, `motion/react`, `recharts`, Vitest, TypeScript.

---

### Task 1: Tab Resolver `homeTab` (Default `riwayat`) & Sub-Menu di `active.ts`

**Files:**
- Create: `lib/home-tab.ts`
- Test: `lib/home-tab.test.ts`
- Modify: `components/shell/active.ts`
- Test: `components/shell/active.test.ts`

- [ ] **Step 1:** Tulis failing test di `lib/home-tab.test.ts` (`homeTab(null)` → `"riwayat"`, `homeTab("dashboard")` → `"dashboard"`, `homeTab("invalid")` → `"riwayat"`) dan perbarui `components/shell/active.test.ts` (`subNavFor("/", null)` → `tabs: ["riwayat", "dashboard"]`, `active: "riwayat"`).
- [ ] **Step 2:** Jalankan `npm test -- lib/home-tab.test.ts components/shell/active.test.ts` (verify RED).
- [ ] **Step 3:** Implementasikan `lib/home-tab.ts` dan daftarkan `ANALITIK_TABS` di `components/shell/active.ts`.
- [ ] **Step 4:** Jalankan test ulang (verify GREEN).

---

### Task 2: Agregasi Data Murni Dashboard (`lib/dashboard.ts`) + Unit Test

**Files:**
- Create: `lib/dashboard.ts`
- Test: `lib/dashboard.test.ts`
- Modify: `lib/queries.ts` (tambah `reimburses_id` di `getActivityRows`)

- [ ] **Step 1:** Tulis failing test di `lib/dashboard.test.ts` untuk `monthlyCashflow` (termasuk refund `reimburses_id` & pengabaian `transfer`), `assetBreakdown` (Net Worth, Saving, Other, Investasi pasif + saham, Kredit terpakai/limit, skip arsip), dan `savingRate` (`null` saat `income <= 0`).
- [ ] **Step 2:** Jalankan `npm test -- lib/dashboard.test.ts` (verify RED).
- [ ] **Step 3:** Implementasikan `lib/dashboard.ts` dan perbarui `getActivityRows` di `lib/queries.ts`.
- [ ] **Step 4:** Jalankan test ulang (verify GREEN).

---

### Task 3: `CashflowChart` & 4-Card Calm `DashboardView`

**Files:**
- Create: `components/dashboard/CashflowChart.tsx`
- Create: `components/dashboard/DashboardView.tsx`

4 kartu terstruktur di kolom kanan (scroll mulus dalam `h-dvh`):
1. **Arus Kas & Tren Bulanan** *(lebar penuh)*: 3 metrik periode terpilih (Pemasukan, Pengeluaran + `Delta`, Arus Kas Bersih + rasio simpan bila ada) + grafik batang `CashflowChart` 6B/12B yang menjawab pertanyaan *"Pemasukan vs pengeluaran beberapa bulan terakhir"*.
2. **Kekayaan Bersih & Sebaran Aset** *(kiri baris 2)*: Hero Net Worth (`Money sensitive`), bar proporsi tenang, daftar Saving · Tunai · Investasi (+ P/L) · Kredit yang langsung menaut ke `/dompet` / `/investasi`.
3. **Kemana Uang Pergi** *(kanan baris 2)*: `CategoryDonut` + 4 kategori teratas (% & nominal, klik → `/analitik/kategori/[id]`) + `EmptyState` jujur bila belum ada pengeluaran.
4. **Rencana & Perlu Ditindak** *(lebar penuh baris 3)*: 1 kartu terpadu berisi ringkasan **Budget** (sisa + aman/hari + bar progres), **Tagihan terdekat** (maks 2 + `PayBillButton`), **Goals aktif** (maks 2 + `Ring` + `GoalMoneyButton`), dan **Tagih ke teman** (muncul hanya bila ada + `SettleOwedButton`).

---

### Task 4: Integrasi `app/(app)/page.tsx`, `AnalyticsView.tsx`, & `lib/i18n-en.ts`

**Files:**
- Modify: `app/(app)/page.tsx`
- Modify: `components/analytics/AnalyticsView.tsx`
- Modify: `lib/i18n-en.ts`

- [ ] Kirim `plan` (cached dari `getPlanningState`) & raw `activity` dari `app/(app)/page.tsx` ke `AnalyticsView`.
- [ ] Baca `tab = homeTab(useSearchParams().get("tab"))` di `AnalyticsView`; tampilkan tab `Riwayat · Dashboard` di HP (`md:hidden`); switch kolom kanan instan antara Riwayat dan `DashboardView`.
- [ ] Tambahkan semua key baru ke `lib/i18n-en.ts`.

---

### Task 5: Verifikasi Penuh & Update Knowledge Vault

**Files:**
- Create: `docs/knowledge/memory/analitik-dashboard.md`
- Modify: `docs/knowledge/README.md`
- Modify: `docs/knowledge/screens.md`

- [ ] Jalankan `npm test`, `npx tsc --noEmit`, dan `npx next build --webpack`.
- [ ] Perbarui vault `docs/knowledge/`.
