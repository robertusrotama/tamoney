# Redesign Navigasi Shell Desktop (Rail Kiri + Sub-Nav Atas + Gradient Canvas) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Meredesain shell navigasi desktop TaMoney mengikuti referensi: top bar (logo kiri, pil sub-menu tengah, pil notifikasi + profil kanan), vertical icon rail 4 menu utama di sisi kiri, kartu saldo bersih di kolom kiri, dan kanvas background gradient lembut dengan ruang kiri-kanan tetap terjaga.

**Architecture:** Memindahkan navigasi utama desktop keluar dari kolom kiri ke dalam `AppShell` sebagai top bar 3-kolom + vertical icon rail kiri, sementara sub-menu tiap rute (`Budget · Goals · Tagihan`, `Saving · Credits · Other`, `Portofolio · Investasi · Insight`) dirender oleh komponen `SubNav` di tengah atas yang menyinkronkan query `?tab=` via `window.history.replaceState` (mekanisme yang sama dengan `RencanaView` & `DompetView`, tanpa context baru). Tampilan mobile (`< 768px`) mempertahankan `ProfileAccordion`, tab internal di dalam kartu, dan bottom `TabBar` + tombol `+` yang sudah ada.

**Tech Stack:** Next.js App Router, React 19, Tailwind CSS v4, `motion/react` (spring + `layoutId`), Vitest, TypeScript.

**Spec:** Permintaan pengguna & gambar referensi visual di percakapan (2026-11-30).

## Global Constraints

- UI Bahasa Indonesia; nama aplikasi **TaMoney**.
- Animasi wajib memakai `motion/react` (spring `bounce: 0`, `layoutId`), bukan CSS transition untuk perpindahan indikator aktif.
- Gaya kode Ponytail: perubahan minimal yang tuntas, pakai ulang `HeaderPanel`, `Notifications`, `Avatar`, `Money`, `BalanceEye`, `useConfirm`, `signOut`.
- `components/shell/active.ts` wajib tetap modul polos (tanpa `"use client"` dan tanpa alias `@/`) agar bisa diimpor langsung oleh Vitest.
- Mendukung tema terang & gelap (`data-theme` / `prefers-color-scheme: dark`), `prefers-reduced-motion`, dan `prefers-contrast: more`.
- Tampilan HP (`< 768px`) tidak boleh regresi: bottom `TabBar`, `+` FAB, `ProfileAccordion`, dan tab sub-menu mobile tetap berfungsi penuh.

## Review Focus

1. **Query `?tab=` kosong atau tidak valid** (mis. `/rencana`, `/dompet?tab=xyz`, `/investasi?tab=`): `subNavFor()` wajib mengembalikan tab bawaan (`budget`, `saving`, `portofolio`) yang identik dengan `planTab` / `walletTab` / `investTab`.
2. **Halaman tanpa sub-menu & halaman non-framed** (`/`, `/pengaturan`, `/analitik/kategori/[id]`, `/budget/[pos]`): `subNavFor()` mengembalikan `null` sehingga pil tengah atas tidak muncul kosong/cacat, dan layout grid tetap rapi.
3. **Tombol Ubah/Hapus Gaji di Rencana → Budget**: saat `tablist` internal disembunyikan di desktop (`md:hidden`), tombol aksi edit & hapus gaji di baris header `RencanaView` tetap tampil di desktop.
4. **Dropdown Profil & Notifikasi di kanan atas**: menggunakan `HeaderPanel` agar posisi tidak keluar viewport kanan, bisa ditutup via Esc/klik luar, dan tidak bentrok dengan `<dialog>` konfirmasi Keluar atau dialog Bayar Tagihan.
5. **Sinkronisasi tinggi `md:h-dvh` pada halaman berbingkai**: tinggi top bar + body harus tetap tepat `100dvh` (`flex flex-col md:h-dvh`) tanpa memicu scrollbar halaman di desktop.

---

### Task 1: Helper Sub-Navigasi & Unit Test (`active.ts`)

**Files:**
- Modify: `components/shell/active.ts`
- Test: `components/shell/active.test.ts`

**Interfaces:**
- Consumes: `planTab` (`../../lib/plan-tab`), `walletTab`, `investTab` (`../../lib/wallet-groups`)
- Produces:
  - `export type SubNavTab = { value: string; label: string }`
  - `export type SubNavConfig = { tabs: readonly SubNavTab[]; active: string }`
  - `export function subNavFor(path: string, tab: string | null): SubNavConfig | null`

- [ ] **Step 1: Write failing tests for `subNavFor` in `components/shell/active.test.ts`**

```ts
import { addTarget, isActive, isFramed, NAV_ITEMS, subNavFor } from "./active";

describe("subNavFor", () => {
  it("returns Budget, Goals, Tagihan on /rencana with budget as default", () => {
    const def = subNavFor("/rencana", null);
    expect(def?.tabs.map((t) => t.value)).toEqual(["budget", "goals", "tagihan"]);
    expect(def?.active).toBe("budget");
    expect(subNavFor("/rencana", "goals")?.active).toBe("goals");
    expect(subNavFor("/rencana", "invalid")?.active).toBe("budget");
  });

  it("returns Saving, Credits, Other on /dompet with saving as default", () => {
    const def = subNavFor("/dompet", null);
    expect(def?.tabs.map((t) => t.value)).toEqual(["saving", "loan", "other"]);
    expect(def?.active).toBe("saving");
    expect(subNavFor("/dompet", "loan")?.active).toBe("loan");
    expect(subNavFor("/dompet", "unknown")?.active).toBe("saving");
  });

  it("returns Portofolio, Investasi, Insight on /investasi with portofolio as default", () => {
    const def = subNavFor("/investasi", null);
    expect(def?.tabs.map((t) => t.value)).toEqual(["portofolio", "investasi", "insight"]);
    expect(def?.active).toBe("portofolio");
    expect(subNavFor("/investasi", "insight")?.active).toBe("insight");
  });

  it("returns null on pages without top sub-nav", () => {
    expect(subNavFor("/", null)).toBeNull();
    expect(subNavFor("/pengaturan", "akun")).toBeNull();
    expect(subNavFor("/budget/pos-1", null)).toBeNull();
    expect(subNavFor("/analitik/kategori/abc", null)).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- components/shell/active.test.ts`
Expected: FAIL (`subNavFor` is not exported from `./active`).

- [ ] **Step 3: Implement `subNavFor(path: string, tab: string | null)` in `components/shell/active.ts`**

Import `walletTab` and `investTab` from `../../lib/wallet-groups` (relative path, no `@/` alias). Define `RENCANA_TABS`, `DOMPET_TABS`, `INVESTASI_TABS` constants matching the exact labels (`Budget`, `Goals`, `Tagihan`; `Saving`, `Credits`, `Other`; `Portofolio`, `Investasi`, `Insight`) and return `{ tabs, active }` for `/rencana`, `/dompet`, `/investasi` respectively, or `null` otherwise.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- components/shell/active.test.ts`
Expected: PASS (all `active.test.ts` specs green).

- [ ] **Step 5: Commit**

```bash
git add components/shell/active.ts components/shell/active.test.ts
git commit -m "feat(shell): add subNavFor route-to-submenu resolver"
```

---

### Task 2: Canvas Background Gradient di `app/globals.css`

**Files:**
- Modify: `app/globals.css`

**Interfaces:**
- Produces: CSS custom property `--c-canvas-bg` (light & dark mode) diterapkan pada `body` sehingga seluruh halaman app memiliki latar pastel mesh gradient lembut seperti referensi (peach hangat kiri-atas, biru langit kanan-atas, lavender lembut kanan-bawah di atas dasar terang `#f4f5f8`; versi gelap halus di dark mode), dengan fallback solid `var(--c-surface)` saat `prefers-contrast: more`.

- [ ] **Step 1: Add `--c-canvas-bg` tokens for light & dark mode in `app/globals.css`**

Di `:root`:
- Base terang `#f4f5f8` dengan multi-layer `radial-gradient` lembut:
  - kiri atas: `radial-gradient(60% 55% at 0% 0%, rgb(255 210 190 / 0.55), transparent 70%)`
  - kanan atas: `radial-gradient(65% 60% at 100% 0%, rgb(186 226 255 / 0.6), transparent 70%)`
  - kanan bawah: `radial-gradient(55% 55% at 92% 95%, rgb(216 204 255 / 0.45), transparent 70%)`
  - kiri bawah: `radial-gradient(50% 50% at 10% 100%, rgb(245 235 255 / 0.35), transparent 70%)`
Di `@media (prefers-color-scheme: dark)` (`:root:not([data-theme="light"])`) dan `:root[data-theme="dark"]`:
- Base gelap `#050507` dengan multi-layer `radial-gradient` halus:
  - kiri atas: `radial-gradient(55% 50% at 0% 0%, rgb(90 55 75 / 0.28), transparent 70%)`
  - kanan atas: `radial-gradient(60% 55% at 100% 0%, rgb(25 75 135 / 0.32), transparent 70%)`
  - kanan bawah: `radial-gradient(50% 50% at 90% 95%, rgb(70 50 130 / 0.24), transparent 70%)`
Terapkan pada `body`:
- `background-color: var(--c-surface);`
- `background-image: var(--c-canvas-bg);`
- `background-attachment: fixed;`
Dan di `@media (prefers-contrast: more)`: `body { background-image: none; }`.

- [ ] **Step 2: Verify build / CSS parse**

Run: `npm run build` (atau verifikasi cepat saat dev)
Expected: Build sukses tanpa error Tailwind/CSS.

- [ ] **Step 3: Commit**

```bash
git add app/globals.css
git commit -m "style: add pastel mesh gradient canvas background for light and dark modes"
```

---

### Task 3: Top-Right `AccountMenu` & Pemisahan `BalanceCard` (Desktop) vs `ProfileAccordion` (Mobile)

**Files:**
- Create: `components/shell/AccountMenu.tsx`
- Modify: `components/shell/ProfileCard.tsx`

**Interfaces:**
- Consumes: `HeaderPanel` (`./HeaderPanel`), `Avatar` (`@/components/ui/Avatar`), `useConfirm` (`@/components/ui/Confirm`), `signOut` (`@/lib/actions/auth`), `Money` (`@/components/ui/Money`), `BalanceEye` (`@/components/ui/Privacy`)
- Produces:
  - `export function AccountMenu({ profile }: { profile: Profile })` in `components/shell/AccountMenu.tsx`
  - Updated `ProfileCard` in `components/shell/ProfileCard.tsx` rendering slim desktop `BalanceCard` (`hidden md:flex`) + mobile `ProfileAccordion` (`md:hidden`).

- [ ] **Step 1: Create `components/shell/AccountMenu.tsx`**

Implementasikan `"use client"` `AccountMenu({ profile }: { profile: Profile })`:
- Memakai `HeaderPanel` (`label={t("Akun {name}", { name: profile.display_name })}`, `width={240}`).
- `trigger`: `<motion.button type="button" onClick={toggle} aria-expanded={open} aria-label={label} whileTap={{ scale: 0.94 }} className="flex shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"><Avatar profile={profile} size={36} /></motion.button>`.
- Isi panel:
  - Header ringkas: nama pengguna (`profile.display_name`) dengan border bawah halus `border-outline`.
  - Link `Pengaturan` (`/pengaturan`) memanggil `close()` saat diklik.
  - Tombol `Keluar` (merah `text-negative`) membuka `useConfirm()` (judul `Keluar dari TaMoney?`, tombol destruktif `Keluar`) dan men-submit `<form action={signOut}>`.
  - Render `{dialog}` dari `useConfirm()` di luar `HeaderPanel` (atau di root fragment) agar modal konfirmasi tetap hidup walau dropdown ditutup.

- [ ] **Step 2: Update `components/shell/ProfileCard.tsx` for desktop Saldo Card + mobile ProfileAccordion**

Di `ProfileCard`:
- Hitung `const balance = totalBalance(wallets);`.
- Render:
  - `<div className="md:hidden"><ProfileAccordion ... /></div>` (HP tetap sama persis: avatar + nama + saldo + mata + bel + accordion).
  - `<BalanceCard balance={balance} />` (atau komponen client kecil/inline `hidden md:flex items-center justify-between gap-3 rounded-[24px] bg-card px-5 py-4`):
    - Kiri: label `Saldo total` (`text-[13px] text-on-surface-variant`) + `<Money value={balance} sensitive className="font-display block text-[26px] leading-tight tracking-[-0.02em] whitespace-nowrap" />`.
    - Kanan: `<BalanceEye className="text-on-surface-variant hover:bg-surface-dim" />`.

- [ ] **Step 3: Commit**

```bash
git add components/shell/AccountMenu.tsx components/shell/ProfileCard.tsx
git commit -m "feat(shell): add top-right AccountMenu and split desktop BalanceCard from mobile ProfileAccordion"
```

---

### Task 4: Redesign `AppShell`, Top Bar (`SubNav` + Logo + Bell/Profil), dan Left Vertical Icon Rail

**Files:**
- Modify: `components/shell/Nav.tsx`
- Modify: `app/(app)/layout.tsx`

**Interfaces:**
- Consumes: `NAV_ITEMS`, `isActive`, `isFramed`, `subNavFor` (`./active`), `AccountMenu` (`./AccountMenu`), `Notifications` (`./Notifications`), `ProfileCard` (`./ProfileCard`)
- Produces:
  - Updated `AppShell({ bell, account, profile, children }: { bell: ReactNode; account: ReactNode; profile: ReactNode; children: ReactNode })`

- [ ] **Step 1: Implement `TopBar`, `SubNav`, and `SideRail` inside `components/shell/Nav.tsx`**

Struktur desktop (`md:` ke atas) di `AppShell`:
- Wrapper utama: `mx-auto flex w-full max-w-[1200px] flex-col px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-32 md:px-6 md:py-5 ${framed ? "md:h-dvh md:overflow-hidden" : ""}`.
- **Desktop Top Bar** (`hidden md:grid md:grid-cols-[1fr_auto_1fr] items-center gap-4 mb-4 shrink-0`):
  - **Kiri:** `<Link href="/" aria-label="TaMoney">` berisi logo `/icons/logo.png` (`width={34} height={34}`, `rounded-[10px]`) — tetap di kiri atas sesuai arahan.
  - **Tengah:** `<SubNav />` (dibungkus `<Suspense fallback={null}>` karena memakai `useSearchParams()`):
    - Panggil `subNavFor(path, searchParams.get("tab"))`. Jika `null`, render `<div />` kosong agar grid 3-kolom tetap simetris.
    - Jika ada, render `role="tablist"` dalam wadah pil `flex items-center gap-1 rounded-full bg-card p-1.5 shadow-pop`.
    - Tiap tab: `<motion.button type="button" role="tab" aria-selected={active} whileTap={{ scale: 0.96 }} onClick={() => setTab(o.value)}>` dengan indikator aktif `<motion.span layoutId="subnav-pill" transition={SPRING} className="absolute inset-0 rounded-full bg-on-surface" />` dan teks aktif `text-card` (kontras tinggi di mode terang maupun gelap, sesuai pil hitam pada referensi).
    - `setTab(v)` memakai `window.history.replaceState(null, "", ...)` identik dengan `RencanaView`/`DompetView`.
  - **Kanan:** `justify-self-end flex items-center gap-1 rounded-full bg-card p-1.5 shadow-pop` berisi `{bell}` dan `{account}`.
- **Mobile Top Bar untuk halaman non-framed** (`!framed`): tampilkan bar ringkas `mb-4 flex items-center justify-between rounded-[28px] bg-card py-2 pr-2 pl-4 md:hidden` (logo + `{bell}`), karena di desktop sudah memakai Top Bar + Side Rail.
- **Body Container** (`flex min-h-0 flex-1 gap-4`):
  - **Left Vertical Icon Rail** (`<SideRail />`, `hidden md:flex shrink-0 flex-col gap-1.5 self-start rounded-[28px] bg-card p-1.5 shadow-pop`):
    - Render 4 item `NAV_ITEMS` (ikon saja, `size-11 rounded-full`), `aria-label={t(i.label)}`, `title={t(i.label)}`, `aria-current={active ? "page" : undefined}`.
    - Item aktif memiliki `<motion.span layoutId="rail-pill" transition={SPRING} className="absolute inset-0 rounded-full bg-on-surface" />` dan ikon `text-card` (non-aktif `text-on-surface-variant hover:text-on-surface`).
  - **Main Content Area** (`min-w-0 flex-1`):
    - Jika `framed`:
      `grid grid-cols-[minmax(0,1fr)] gap-4 md:h-full md:grid-cols-[440px_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)_auto]`
      - Row 1 col 1: `<div className="md:col-start-1 md:row-start-1">{profile}</div>`
      - `{children}` mengisi `md:col-start-1 md:row-start-2`, `md:col-start-1 md:row-start-3`, dan `md:col-start-2 md:row-span-3 md:row-start-1`.
    - Jika `!framed`:
      Render `{children}` (dengan tombol `CatatButton` opsional di atas atau tetap bersih).
- Pertahankan `<TabBar />` mobile di bawah tanpa perubahan.

- [ ] **Step 2: Wire `bell` and `account` props in `app/(app)/layout.tsx`**

Di `app/(app)/layout.tsx`:
- Import `AccountMenu` dari `@/components/shell/AccountMenu`.
- Pass `bell={bell}`, `account={<AccountMenu profile={profile} />}`, dan `profile={<ProfileCard profile={profile} wallets={wallets} notices={noticeProps} />}` ke `<AppShell>`.
- Hapus import `NavCard` yang tidak lagi dipakai.

- [ ] **Step 3: Commit**

```bash
git add components/shell/Nav.tsx app/\(app\)/layout.tsx
git commit -m "feat(shell): redesign desktop shell with top bar, center SubNav, right profile/notif, and left icon rail"
```

---

### Task 5: Sinkronisasi Grid 3-Baris & Sembunyikan Duplikat Tab Desktop di Semua Halaman Berbingkai

**Files:**
- Modify: `components/plan/RencanaView.tsx`
- Modify: `components/wallets/DompetView.tsx`
- Modify: `components/analytics/AnalyticsView.tsx`
- Modify: `app/(app)/page.tsx`
- Modify: `components/settings/SettingsView.tsx`
- Modify: `app/(app)/loading.tsx`
- Modify: `app/(app)/rencana/loading.tsx`
- Modify: `app/(app)/dompet/loading.tsx`
- Modify: `app/(app)/investasi/loading.tsx`
- Modify: `app/(app)/pengaturan/loading.tsx`

**Interfaces:**
- Consumes: 3-row framed grid contract dari `AppShell` (`md:row-start-1` = Saldo Card, `md:row-start-2` = Left Panel, `md:row-start-3` = Bottom CTA, `md:col-start-2 md:row-span-3 md:row-start-1` = Right Column).

- [ ] **Step 1: Update `components/plan/RencanaView.tsx`**

- Ubah grid placement:
  - `FlipPanel`: `md:col-start-1 md:row-start-3` → `md:col-start-1 md:row-start-2`
  - Bottom CTA wrapper: `md:col-start-1 md:row-start-4` → `md:col-start-1 md:row-start-3`
  - Right column wrapper: `md:col-start-2 md:row-span-4 md:row-start-1` → `md:col-start-2 md:row-span-3 md:row-start-1`
- Sembunyikan `role="tablist"` internal di desktop (`md:hidden`) karena sudah pindah ke `SubNav` atas; jaga agar container header hanya tampil di desktop ketika `tab === "budget" && budget` (sehingga tombol Ubah/Hapus Gaji tetap mudah diakses di pojok kanan atas kartu Budget).

- [ ] **Step 2: Update `components/wallets/DompetView.tsx`**

- Ubah grid placement:
  - `FlipPanel`: `md:col-start-1 md:row-start-3` → `md:col-start-1 md:row-start-2`
  - Bottom CTA wrapper: `md:col-start-1 md:row-start-4` → `md:col-start-1 md:row-start-3`
  - Right column wrapper: `md:col-start-2 md:row-span-4 md:row-start-1` → `md:col-start-2 md:row-span-3 md:row-start-1`
- Tambahkan `md:hidden` pada `div[role="tablist"]` internal (tab `Saving · Credits · Other` dan `Portofolio · Investasi · Insight` di desktop kini di `SubNav` atas).

- [ ] **Step 3: Update `components/analytics/AnalyticsView.tsx`, `app/(app)/page.tsx`, dan `components/settings/SettingsView.tsx`**

- `AnalyticsView.tsx`: `md:row-start-3` → `md:row-start-2`, `md:row-start-4` → `md:row-start-3`, `md:row-span-4` → `md:row-span-3`.
- `app/(app)/page.tsx` (empty state pengguna baru): `md:row-start-3` → `md:row-start-2`.
- `SettingsView.tsx`: `md:row-start-3` → `md:row-start-2`, `md:row-start-4` → `md:row-start-3`, `md:row-span-4` → `md:row-span-3`.

- [ ] **Step 4: Update semua file `loading.tsx` berbingkai**

Perbarui `md:row-start-3` → `md:row-start-2`, `md:row-start-4` → `md:row-start-3`, `md:row-span-4` → `md:row-span-3` pada:
- `app/(app)/loading.tsx`
- `app/(app)/rencana/loading.tsx`
- `app/(app)/dompet/loading.tsx`
- `app/(app)/investasi/loading.tsx`
- `app/(app)/pengaturan/loading.tsx`

- [ ] **Step 5: Run full test suite & production build**

Run: `npm test && npm run build`
Expected: Semua unit test lulus dan `next build` sukses tanpa error tipe atau lint.

- [ ] **Step 6: Commit**

```bash
git add components/plan/RencanaView.tsx components/wallets/DompetView.tsx components/analytics/AnalyticsView.tsx app/\(app\)/page.tsx components/settings/SettingsView.tsx app/\(app\)/loading.tsx app/\(app\)/rencana/loading.tsx app/\(app\)/dompet/loading.tsx app/\(app\)/investasi/loading.tsx app/\(app\)/pengaturan/loading.tsx
git commit -m "refactor(layout): align framed views and skeletons to 3-row grid and hide duplicate desktop tabs"
```

---

### Task 6: Verifikasi Visual & Pembaruan Knowledge Vault

**Files:**
- Create: `docs/knowledge/memory/redesign-navigasi-rail.md`
- Modify: `docs/knowledge/README.md`
- Modify: `docs/knowledge/design-system.md`
- Modify: `docs/knowledge/screens.md`

- [ ] **Step 1: Verifikasi visual di browser (desktop & mobile, terang & gelap)**

Jalankan `npm run dev` dan cek rute:
- `/` (Riwayat: tanpa pil sub-menu tengah, kartu saldo bersih, rail kiri aktif di Riwayat, tidak ada scroll halaman di desktop)
- `/rencana` (pil tengah `Budget · Goals · Tagihan` berganti instan, tombol edit/hapus gaji tetap muncul di Budget)
- `/dompet` (pil tengah `Saving · Credits · Other` berganti instan, tumpukan kartu & detail berfungsi)
- `/investasi` (pil tengah `Portofolio · Investasi · Insight` berganti instan)
- `/pengaturan` (tanpa pil tengah, 7 kategori tetap di kiri)
- Klik notifikasi & avatar di kanan atas (dropdown terbuka rapi, tidak terpotong viewport)
- Cek viewport mobile (`390px`): `ProfileAccordion`, tab internal kartu, dan bottom `TabBar` + `+` FAB tetap normal.

- [ ] **Step 2: Dokumentasikan keputusan baru di vault Obsidian**

- Tulis `docs/knowledge/memory/redesign-navigasi-rail.md` (frontmatter `title/tags/type/updated`, fakta + **Why** + **How to apply**, `[[wikilink]]`).
- Tautkan `[[redesign-navigasi-rail]]` di `docs/knowledge/README.md`.
- Perbarui bagian shell di `docs/knowledge/design-system.md` dan `docs/knowledge/screens.md`.

- [ ] **Step 3: Final commit**

```bash
git add docs/knowledge/
git commit -m "docs: document redesigned desktop rail and top sub-nav shell"
```
