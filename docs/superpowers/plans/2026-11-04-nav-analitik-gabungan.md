# Redesain nav dan Analitik gabungan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tiga menu (Analitik · Rencana · Dompet) dengan tombol + terpisah di HP, Budget menjadi tab di Rencana, dan Ringkasan + Analitik menjadi satu halaman di `/`.

**Architecture:** Logika murni (menu aktif, URL redirect, tab Rencana, aksi tombol +) dipisah ke modul kecil yang dites Vitest. Halaman diubah di atas modul itu: Budget diekstrak menjadi `BudgetView` dan dirender sebagai tab Rencana; `/` mengambil alih logika `/analitik`; rute lama menjadi redirect.

**Tech Stack:** Next.js (app router, server components), React, `motion/react`, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-04-nav-analitik-gabungan-design.md`

## Global Constraints

- UI Bahasa Indonesia; teks baru dibungkus `t()` dan ditambahkan ke `lib/i18n-en.ts` (tes i18n memeriksanya).
- Animasi memakai `motion/react`, bukan transisi CSS; token dan komponen dari `docs/knowledge/design-system.md`.
- Zona waktu `Asia/Jakarta`; uang rupiah utuh lewat `lib/money.ts` (tidak ada logika uang baru).
- Vitest tidak punya alias `@/`: logika yang dites hanya mengimpor relatif dan tidak mengimpor komponen.
- Tidak ada migrasi database. Jangan push atau deploy; commit per task.
- Working tree punya edit pengguna yang belum di-commit (`app/(app)/budget/page.tsx`, `app/(app)/page.tsx`, `components/shell/QuickAdd.tsx`, `PlanCards.tsx`, dan lainnya): selalu baca keadaan file saat ini sebelum mengubahnya, dan bawa isinya.
- Tes lama `lib/i18n.test.ts` ('Buat goal atau tagihan') gagal karena edit pengguna; bukan bagian pekerjaan ini.

## Review Focus

1. URL lama `/analitik?...filter...` dan `/budget?periode=...` yang tersimpan sebagai bookmark: seluruh query ikut ke tujuan baru, dan query kosong tidak menambah `?` (Task 1).
2. `?tab=` tak dikenal atau kosong di Rencana: jatuh ke Budget, bukan layar kosong (Task 1).
3. Tombol + di Rencana: menekan tombol tambah yang tepat per tab (Budget → Catat gaji, Goals/Tagihan → Buat goal atau tagihan), dan Catat biasa di halaman lain (Task 1).
4. Tab menyala pada rute bersarang: `/analitik/kategori/x` → Analitik, `/budget/pos` → Rencana (Task 1).
5. Pengguna tanpa dompet melihat kartu "Buat dompet pertama", bukan heatmap kosong (Task 3, dicek lewat pembacaan kode dan build; tidak ada tes otomatis).

---

### Task 1: Logika murni (menu aktif, redirect, tab Rencana, aksi +)

**Files:**
- Create: `components/shell/active.ts`, `lib/redirects.ts`, `lib/plan-tab.ts`
- Test: `components/shell/active.test.ts`, `lib/redirects.test.ts`, `lib/plan-tab.test.ts`

**Interfaces:**
- Produces:
  - `lib/plan-tab.ts`: `type PlanTab = "budget" | "goals" | "tagihan"`; `planTab(v: string | null | undefined): PlanTab` (tidak dikenal → `"budget"`).
  - `components/shell/active.ts`: `NAV_ITEMS: { href: "/" | "/rencana" | "/dompet"; label: string; icon: string }[]` (urutan Analitik, Rencana, Dompet; ikon `bar_chart`, `flag`, `account_balance_wallet`); `isActive(path: string, href: string): boolean`; `addTarget(path: string, tab: string | null): "catat" | "salary" | "plan"`.
  - `lib/redirects.ts`: `redirectUrl(to: string, sp: Record<string, string | string[] | undefined>, extra?: Record<string, string>): string`.

- [ ] **Step 1: Write the failing tests**
  - `plan-tab.test.ts`: `planTab("tagihan")` → `"tagihan"`; `"goals"` → `"goals"`; `"budget"` → `"budget"`; `undefined`, `null`, `""`, `"x"` → `"budget"`.
  - `active.test.ts`: `isActive("/", "/")` true; `isActive("/analitik/kategori/abc", "/")` true; `isActive("/rencana", "/")` false; `isActive("/rencana", "/rencana")` true; `isActive("/budget/pos-1", "/rencana")` true; `isActive("/dompet", "/dompet")` true; `isActive("/dompet", "/")` false; `isActive("/pengaturan", "/")` false. `addTarget("/rencana", "budget")` → `"salary"`; `("/rencana", null)` → `"salary"` (tab bawaan Budget); `("/rencana", "goals")` → `"plan"`; `("/rencana", "tagihan")` → `"plan"`; `("/budget/x", null)` → `"salary"` (halaman pos budget); `("/", null)` → `"catat"`; `("/dompet", "goals")` → `"catat"`.
  - `redirects.test.ts`: `redirectUrl("/", { p: "minggu", d: "2026-11-02" })` → `"/?p=minggu&d=2026-11-02"`; `redirectUrl("/", {})` → `"/"`; `redirectUrl("/rencana", { periode: "2026-10" }, { tab: "budget" })` → `"/rencana?tab=budget&periode=2026-10"`; `redirectUrl("/", { kategori: ["a", "b"] })` → `"/?kategori=a&kategori=b"`; nilai `undefined` dilewati; `extra` menimpa kunci yang sama dari `sp`.
- [ ] **Step 2: Run** `npx vitest run lib/plan-tab.test.ts lib/redirects.test.ts components/shell/active.test.ts` — Expected: FAIL (modul belum ada).
- [ ] **Step 3: Implement** ketiga modul sesuai Interfaces. `isActive`: `href === "/"` aktif untuk `/` dan `/analitik*`; `href === "/rencana"` aktif untuk `/rencana*` dan `/budget*`; selain itu `path.startsWith(href)`. `addTarget`: `/rencana*` atau `/budget*` → `planTab(tab) === "budget" ? "salary" : "plan"`; lainnya `"catat"`. `redirectUrl` memakai `URLSearchParams` (extra dulu, lalu sisa `sp`; kunci yang ada di `extra` tidak diulang).
- [ ] **Step 4: Run** perintah Step 2 — Expected: PASS.
- [ ] **Step 5: Commit** `feat: pure helpers for the new nav, redirects and Rencana tabs`.

---

### Task 2: Rencana dengan tab Budget | Goals | Tagihan

**Files:**
- Create: `components/budget/BudgetView.tsx`
- Modify: `components/plan/PlanTabs.tsx`, `app/(app)/rencana/page.tsx`, `components/budget/PosRow.tsx` (`router.push` periode), `components/budget/SalaryForm.tsx` (`router.push("/budget")`), `app/(app)/budget/[pos]/page.tsx` (tombol kembali), `lib/i18n-en.ts`
- Source of the move: `app/(app)/budget/page.tsx` (isinya dipindah; file ini dibiarkan sementara, diganti redirect di Task 5)

**Interfaces:**
- Consumes: `planTab`, `PlanTab` (Task 1); `getPlanningState`, `loadPeriodView`, `getWallets` yang sudah dipakai halaman Budget.
- Produces:
  - `BudgetView({ s, wallets, sp }: { s: PlanningState; wallets: Wallet[]; sp: Record<string, string | string[] | undefined> }): Promise<JSX.Element>` — server component, isi halaman Budget saat ini tanpa `<h1>`.
  - `PlanTabs({ initial, budget, goals, bills }: { initial: PlanTab; budget: ReactNode; goals: ReactNode; bills: ReactNode })` dengan segmen `Budget | Goals | Tagihan`.

- [ ] **Step 1: Extract `BudgetView`** — salin isi `app/(app)/budget/page.tsx` **versi saat ini di working tree** (termasuk edit pengguna) ke `BudgetView`; hapus `<h1>Budget</h1>` tetapi pertahankan `SalaryButton` tersembunyi (`sr-only`, `data-add="salary"`) di semua cabang (termasuk keadaan kosong). Semua tautan `/budget?periode=` menjadi `/rencana?tab=budget&periode=`; `/budget/[pos]` tetap.
- [ ] **Step 2: Update** `PlanTabs` ke tiga tab (nilai `planTab`, disinkronkan ke `?tab=` lewat `useUrlState`, hanya konten aktif dirender), dan `rencana/page.tsx`: `initial={planTab(one(sp.tab))}`, `budget={<BudgetView s={s} wallets={wallets} sp={sp} />}`. Tambahkan label "Budget" ke `lib/i18n-en.ts` bila belum ada.
- [ ] **Step 3: Update link internal budget** — `PosRow.tsx` (`router.push` ke `/rencana?tab=budget&periode=${v}`), `SalaryForm.tsx` (`router.push("/rencana?tab=budget")`), `budget/[pos]/page.tsx` (tombol kembali ke `/rencana?tab=budget&periode=…`).
- [ ] **Step 4: Verify** — `npx tsc --noEmit` tanpa error baru dan `npm run build` sukses. Expected: rute `/rencana` dan `/budget/[pos]` tercantum di output build.
- [ ] **Step 5: Commit** `feat: Budget becomes a tab of Rencana`.

---

### Task 3: Halaman gabungan di `/` dan redirect `/analitik`

**Files:**
- Create: `components/analytics/CategoryPanel.tsx`
- Modify: `app/(app)/page.tsx`, `app/(app)/analitik/page.tsx` (menjadi redirect), `components/analytics/AnalyticsView.tsx`, `components/analytics/Heatmap.tsx`, `lib/i18n-en.ts`

**Interfaces:**
- Consumes: `redirectUrl` (Task 1); logika data dari `analitik/page.tsx` (`periodFromParams`, `isoRange`, `getTransactionsBetween`, `getActivityRows`, `dailyTotals`, `HEAT_MONTHS`, `monthBlocks`); `RekapCard`, `WalletDialog`.
- Produces:
  - `CategoryPanel({ breakdown, periodQs, pending }: { breakdown: ReturnType<typeof categoryBreakdown>; periodQs: string; pending: boolean })` — donut + daftar kategori (isi kolom Kategori lama), tautan ke `/analitik/kategori/[id]?{periodQs}`.
  - `AnalyticsView` merender sendiri judul `Analitik` + tombol ikon donut (membuka `Dialog` berisi `CategoryPanel`), lalu Heatmap, FilterBar, kartu Pengeluaran | Pemasukan, dan Riwayat berlebar penuh.

- [ ] **Step 1: Extract `CategoryPanel`** dari `AnalyticsView` (donut, daftar, keadaan kosong/skeleton) tanpa mengubah perhitungan.
- [ ] **Step 2: Restructure `AnalyticsView`** menurut spec: header (`large-title` "Analitik" + `IconButton` donut dengan `aria-label` "Kategori" yang membuka `Dialog` berisi `CategoryPanel`), Heatmap, `FilterBar`, kartu dua kolom **Pengeluaran | Pemasukan** (masing-masing `Delta` vs periode sebelumnya; kartu Surplus dihapus), Riwayat satu kolom. Dialog memakai `useDialog` dan `Dialog` dari `components/ui/Dialog`.
- [ ] **Step 3: Resize `Heatmap`** — kotak `size-[18px] rounded-[5px]`, jarak antar-kotak/minggu `gap-[3px]`, label bulan `h-5 text-[12px]`, label hari `h-[18px] text-[12px]`, offset atas kolom label hari = tinggi label bulan + margin (26 px); jarak antar-bulan `gap-4`.
- [ ] **Step 4: Rewrite `app/(app)/page.tsx`** — logika `analitik/page.tsx` (periode, transaksi + sebelumnya, `heat`), judul dokumen "Analitik · TaMoney"; bila tidak ada dompet aktif: kartu "Buat dompet pertama" (isi sama seperti Ringkasan lama) menggantikan seluruh konten; selain itu `AnalyticsView` lalu `RekapCard month={shiftMonth(today.slice(0, 7), -1)}` di paling bawah. Hapus tanggal/ucapan, hero harian, `PlanCards`, "Hari Ini", dan aside Catat Cepat dari halaman ini.
- [ ] **Step 5: Redirect `/analitik`** — `app/(app)/analitik/page.tsx` menjadi `redirect(redirectUrl("/", await searchParams))`. `/analitik/kategori/[id]` tidak diubah.
- [ ] **Step 6: Verify** — `npx tsc --noEmit` tanpa error baru, `npx vitest run` (hanya tes i18n lama yang boleh gagal), `npm run build` sukses (rute `/` dan `/analitik` tercantum). Periksa dengan membaca kode bahwa cabang tanpa dompet tidak merender heatmap.
- [ ] **Step 7: Commit** `feat: Ringkasan and Analitik merged at /`.

---

### Task 4: Navigasi baru dan tombol + terpisah

**Files:**
- Modify: `components/shell/Nav.tsx`, `components/shell/QuickAdd.tsx`, `components/shell/PrefetchMenus.tsx`, `lib/i18n-en.ts`

**Interfaces:**
- Consumes: `NAV_ITEMS`, `isActive`, `addTarget` (Task 1).
- Produces: sidebar dan TabBar dengan 3 menu; tombol + HP terpisah di kanan bar; `MENU_ROUTES = ["/", "/rencana", "/dompet", "/pengaturan"]`.

- [ ] **Step 1: Nav.tsx** — hapus `ITEMS`/`isActive` lokal, pakai `NAV_ITEMS` dan `isActive` dari `active.ts` untuk Sidebar dan TabBar (`n = 3`, logika lensa dan geser tidak berubah). TabBar: kurangi lebar dengan `right-[calc(1rem+56px+0.75rem)]` agar ada ruang untuk tombol +.
- [ ] **Step 2: QuickAdd.tsx** — ganti `onPlan`/`onBudget` dengan `const target = addTarget(path, useSearchParams().get("tab"))`; `direct = target !== "catat"`; label/aria "Catat gaji" bila `"salary"`, "Buat goal atau tagihan" bila `"plan"`. Tombol + HP: `fixed right-4 bottom-[calc(0.75rem+env(safe-area-inset-bottom))]`, bulat dengan tinggi sama dengan TabBar (ukur; target 56–60 px) supaya pusatnya sejajar; menu pop tetap di atas tombol. Toolbar desktop mengikuti `target`.
- [ ] **Step 3: PrefetchMenus.tsx** — perbarui `MENU_ROUTES`.
- [ ] **Step 4: Verify** — `npx tsc --noEmit`, `npx vitest run components/shell lib/redirects.test.ts lib/plan-tab.test.ts`, `npm run build`. Expected: tes lulus, build sukses.
- [ ] **Step 5: Commit** `feat: three-item nav with a separate + button`.

---

### Task 5: Redirect `/budget` dan perbarui tautan ke rute lama

**Files:**
- Modify: `app/(app)/budget/page.tsx`, `lib/notifications.ts`, `lib/notifications.test.ts`, `components/wallets/WalletCard.tsx`, `components/analytics/CategoryView.tsx`, `app/manifest.ts`

**Interfaces:**
- Consumes: `redirectUrl` (Task 1).

- [ ] **Step 1: Write the failing test** — di `lib/notifications.test.ts` ubah ekspektasi `href` notifikasi gaji dan budget menjadi `"/rencana?tab=budget"` dan notifikasi yang menuju Analitik menjadi `"/"`.
- [ ] **Step 2: Run** `npx vitest run lib/notifications.test.ts` — Expected: FAIL pada href lama.
- [ ] **Step 3: Implement** — `lib/notifications.ts` (3 tempat: `/budget` → `/rencana?tab=budget`, `/analitik` → `/`); `app/(app)/budget/page.tsx` menjadi `redirect(redirectUrl("/rencana", await searchParams, { tab: "budget" }))`; `WalletCard.tsx` (dua tautan `/analitik?dompet=` → `/?dompet=`); `CategoryView.tsx` (tautan kembali ke `/?…`); `app/manifest.ts` (shortcut Analitik → `/`).
- [ ] **Step 4: Run** `npx vitest run lib/notifications.test.ts` lalu seluruh `npx vitest run` — Expected: PASS (selain tes i18n lama); `npm run build` sukses.
- [ ] **Step 5: Commit** `feat: old /budget and /analitik links land on their new homes`.

---

### Task 6: Bersih-bersih dan dokumentasi

**Files:**
- Delete (bila tidak ada pemakai lain): `components/dashboard/PlanCards.tsx`
- Modify: `docs/knowledge/screens.md`, `docs/knowledge/README.md`, `docs/knowledge/memory/session-handoff.md`
- Create: `docs/knowledge/memory/nav-tiga-menu.md`

- [ ] **Step 1: Cek pemakai** — pastikan `PlanCards` tak diimpor di mana pun lalu hapus; jalankan `npx tsc --noEmit` dan `npm run build` — Expected: sukses.
- [ ] **Step 2: Tulis dokumentasi** — `nav-tiga-menu.md` (frontmatter `title/tags/type/updated`; fakta + **Why** + **How to apply**; `[[wikilink]]` ke catatan terkait), tautkan di `README.md`, perbarui `screens.md` dan `session-handoff.md` (nav baru, Budget di Rencana, halaman gabungan, rute lama dialihkan).
- [ ] **Step 3: Run** `npx vitest run` dan `npm run build` — Expected: seluruh tes lulus selain tes i18n lama; build sukses.
- [ ] **Step 4: Commit** `docs: three-menu nav and merged Analitik`.
