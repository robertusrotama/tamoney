# Mobile Wallet Stack & Draggable History Sheet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengubah tampilan default `/dompet` (dan `/investasi`) di HP (`< 768px`) menjadi tumpukan kartu dompet vertikal dengan animasi reveal & smooth scroll GSAP, serta overlay kartu terpilih + sheet riwayat transaksi yang dapat diseret ke atas hingga full history.

**Architecture:** Menambahkan dependensi `gsap` dan memisahkan UI HP dari desktop di `DompetView` lewat dua komponen khusus (`MobileWalletStack` dan `MobileWalletSheet`), ditambah modul murni `lib/wallet-sheet.ts` untuk perhitungan detent & snap sheet yang diuji unit. Overlay sheet dirender via `createPortal` di `z-50` (di atas `TabBar` `z-40`, di bawah `<dialog>` konfirmasi hapus dan struk `TxReceipt`), sementara layout desktop 2 kolom tetap utuh.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, GSAP (`gsap`, `gsap/ScrollTrigger`, `gsap/Draggable`), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-05-mobile-wallet-stack-design.md`

## Global Constraints
- UI Bahasa Indonesia di seluruh teks terlihat; nama produk tetap TaMoney.
- Token warna, radius, dan tipografi memakai sistem di `app/globals.css` / `docs/knowledge/design-system.md`.
- Hanya memengaruhi tampilan HP (`< 768px`, `phone === true`); desktop (`md:` ≥ 768px) tidak berubah.
- `prefers-reduced-motion: reduce` harus dihormati (skip animasi transform GSAP, tampil instan).
- `useMedia("(max-width: 767px)")` mengembalikan `false` di SSR; jangan merender portal atau membaca `window` sebelum mount.
- Tab `Saving | Credits | Other` (dan `Portofolio | Investasi | Insight` di `/investasi`) tetap dipertahankan.

## Review Focus
- Viewport HP pendek/landscape (`viewportHeight <= 400` atau `0`): `fullY` dan `halfY` harus selalu terurut (`fullY < halfY < closeY`) tanpa nilai negatif atau `NaN`.
- Flick cepat ke atas dari `half` (`velocityY < -450` px/s) dengan jarak seret kecil tetap harus snap ke `full`.
- Flick cepat ke bawah dari `full` (`velocityY > 450` px/s) harus turun ke `half` (tidak langsung menutup overlay kecuali posisi sudah melewati ambang tutup di bawah `halfY`).
- Pindah tab (`Saving` → `Credits` / `Other`) atau arsip/hapus kartu saat sheet terbuka harus menutup sheet dengan bersih tanpa state yatim (`pick` tetap menunjuk kartu yang tidak ada di `list`).
- Interaksi drag/scroll di HP: scroll daftar transaksi di dalam sheet tidak memicu drag tutup saat pengguna sedang menggulir ke bawah di isi list, dan `<dialog>` (`TxReceipt` / `Hapus`) harus selalu tampil di atas sheet (`z-50`).

---

### Task 1: Tambah `gsap` & helper murni detent/snap sheet (`lib/wallet-sheet.ts`)

**Files:**
- Modify: `package.json` (install `gsap`)
- Create: `lib/wallet-sheet.ts`
- Test: `lib/wallet-sheet.test.ts`

**Interfaces:**
- Produces:
  - `export type SheetDetents = { fullY: number; halfY: number; closeY: number }`
  - `export type SheetSnap = "full" | "half" | "close"`
  - `export function sheetDetents(viewportHeight: number): SheetDetents`
  - `export function resolveSheetSnap(currentY: number, velocityY: number, detents: SheetDetents): SheetSnap`

- [ ] **Step 1: Install `gsap`**

Run: `npm install gsap`
Expected: `package.json` dan `package-lock.json` ter-update dengan `"gsap"`.

- [ ] **Step 2: Write the failing tests in `lib/wallet-sheet.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { resolveSheetSnap, sheetDetents } from "./wallet-sheet";

describe("sheetDetents", () => {
  it("computes ordered detents for a standard 844px phone viewport", () => {
    const d = sheetDetents(844);
    expect(d.fullY).toBeGreaterThanOrEqual(40);
    expect(d.fullY).toBeLessThan(d.halfY);
    expect(d.halfY).toBeLessThan(d.closeY);
    expect(d.closeY).toBe(844);
  });

  it("keeps fullY < halfY < closeY even on very short or zero viewports", () => {
    for (const h of [0, 180, 360]) {
      const d = sheetDetents(h);
      expect(Number.isFinite(d.fullY)).toBe(true);
      expect(d.fullY).toBeGreaterThanOrEqual(0);
      expect(d.fullY).toBeLessThan(d.halfY);
      expect(d.halfY).toBeLessThan(d.closeY);
    }
  });
});

describe("resolveSheetSnap", () => {
  const detents = sheetDetents(844); // fullY ~ 56, halfY ~ 439, closeY = 844

  it("snaps to full on a fast upward flick from half even with small displacement", () => {
    expect(resolveSheetSnap(detents.halfY - 24, -600, detents)).toBe("full");
  });

  it("snaps to half (not close) on a fast downward flick from full", () => {
    expect(resolveSheetSnap(detents.fullY + 30, 600, detents)).toBe("half");
  });

  it("closes on a downward flick from half", () => {
    expect(resolveSheetSnap(detents.halfY + 24, 600, detents)).toBe("close");
  });

  it("closes when dragged slowly past 35% of the gap below halfY", () => {
    const threshold = detents.halfY + (detents.closeY - detents.halfY) * 0.36;
    expect(resolveSheetSnap(threshold, 0, detents)).toBe("close");
  });

  it("snaps to the nearest upper detent when released slowly between full and half", () => {
    const closerToFull = detents.fullY + (detents.halfY - detents.fullY) * 0.3;
    const closerToHalf = detents.fullY + (detents.halfY - detents.fullY) * 0.7;
    expect(resolveSheetSnap(closerToFull, 0, detents)).toBe("full");
    expect(resolveSheetSnap(closerToHalf, 0, detents)).toBe("half");
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run lib/wallet-sheet.test.ts`
Expected: FAIL with cannot resolve `./wallet-sheet`.

- [ ] **Step 4: Implement `sheetDetents` and `resolveSheetSnap` in `lib/wallet-sheet.ts`**

- `sheetDetents(viewportHeight: number)`: clamp `safeH = Math.max(240, Number.isFinite(viewportHeight) ? viewportHeight : 844)`. `fullY = Math.max(24, Math.min(64, Math.round(safeH * 0.065)))`. `halfY = Math.max(fullY + 96, Math.round(safeH * 0.52))`. `closeY = Math.max(halfY + 48, Math.round(safeH))`.
- `resolveSheetSnap(currentY: number, velocityY: number, detents: SheetDetents)`:
  - `FLICK = 450` (px/s).
  - `closeThreshold = detents.halfY + (detents.closeY - detents.halfY) * 0.35`.
  - If `currentY >= closeThreshold`: return `"close"`.
  - If `velocityY <= -FLICK`: return `"full"`.
  - If `velocityY >= FLICK`: return `currentY >= detents.halfY - 20 ? "close" : "half"`.
  - Otherwise return `currentY <= (detents.fullY + detents.halfY) / 2 ? "full" : "half"`.

- [ ] **Step 5: Run test to verify it passes and commit**

Run: `npx vitest run lib/wallet-sheet.test.ts`
Expected: PASS (all 7 tests green).

```bash
git add package.json package-lock.json lib/wallet-sheet.ts lib/wallet-sheet.test.ts
git commit -m "feat(dompet): add gsap and mobile wallet sheet detent math"
```

---

### Task 2: Buat komponen `components/wallets/MobileWalletStack.tsx`

**Files:**
- Create: `components/wallets/MobileWalletStack.tsx`

**Interfaces:**
- Consumes: `Wallet` (`@/lib/types`), `CardNetwork` (`@/lib/card-network`), `SortableCard` (`./SortableCard`), `CARD_H`, `WalletFace` (`./WalletFace`), `EmptyState` (`@/components/ui/EmptyState`), `useT` (`@/components/I18n`), `gsap` & `ScrollTrigger`.
- Produces:
  - `export function MobileWalletStack(props: { list: Wallet[]; tabKey: string; inv: boolean; networks: Record<string, CardNetwork>; onPick: (id: string) => void; onMove: (id: string, to: number) => void; onDrop: () => void }): JSX.Element`

- [ ] **Step 1: Implement `MobileWalletStack` in `components/wallets/MobileWalletStack.tsx`**

Detail implementasi yang harus dipenuhi:
- Konstanta overlap vertikal: `STACK_STEP = 76` px (cukup untuk menampilkan header logo + nama dompet + pil saldo tiap kartu, dengan kartu terbawah terlihat utuh `CARD_H = 207`).
- Bila `list.length === 0`, tampilkan `<EmptyState>` dengan salinan yang sama seperti `DompetView` (membedakan `inv` vs non-`inv`).
- Setiap kartu dibungkus `<SortableCard id={w.id} index={i} count={list.length} step={STACK_STEP} axis="y" onMove={onMove} onDrop={onDrop} style={{ zIndex: i + 1, marginBottom: i < list.length - 1 ? STACK_STEP - CARD_H : 0 }}>`.
- Di dalam `SortableCard`: element wrapper dengan atribut data `data-stack-card` (target animasi GSAP) berisi `<button type="button" onClick={() => onPick(w.id)} aria-label={t("Buka kartu {name}", { name: w.name })} className="relative block w-full rounded-[16px] text-left outline-none transition-transform active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-primary">` yang merender `<WalletFace wallet={w} card={w.card_last4 ? { number: `•••• ${w.card_last4}` } : undefined} network={networks[w.id]} />`.
- **GSAP (`useEffect` dengan `gsap.registerPlugin(ScrollTrigger)` & `gsap.context(..., containerRef)`):**
  - Hormati `window.matchMedia("(prefers-reduced-motion: reduce)").matches`: bila aktif, jangan jalankan animasi transform.
  - **Reveal dari bawah ke atas:** `gsap.fromTo(cards, { y: 56, opacity: 0, scale: 0.96 }, { y: 0, opacity: 1, scale: 1, duration: 0.52, stagger: 0.045, ease: "power3.out", clearProps: "transform" })` setiap `tabKey` atau jumlah kartu awal berubah.
  - **Smooth scroll stack:** pasang `ScrollTrigger.create` pada kontainer stack (`start: "top bottom"`, `end: "bottom top"`, `scrub: true`) atau `onUpdate` dengan `gsap.quickTo` yang menggeser halus `y` (mis. ±10px progresif berdasarkan indeks & progres scroll) saat pengguna scroll naik/turun sehingga tumpukan kartu terasa elastis dan mulus tanpa merusak posisi tap/drag `SortableCard`.
  - Selalu panggil `ctx.revert()` di cleanup `useEffect`.

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: 0 TypeScript errors.

- [ ] **Step 3: Commit**

```bash
git add components/wallets/MobileWalletStack.tsx
git commit -m "feat(dompet): add MobileWalletStack with GSAP reveal and scroll motion"
```

---

### Task 3: Buat komponen `components/wallets/MobileWalletSheet.tsx`

**Files:**
- Create: `components/wallets/MobileWalletSheet.tsx`

**Interfaces:**
- Consumes: `sheetDetents`, `resolveSheetSnap` (`@/lib/wallet-sheet`), `FlipCard` (`./FlipCard`), `WalletFace`, `WalletBack` (`./WalletFace`), `WalletForm` (`./WalletForm`), `Portfolio` (`./Portfolio`), `TxCard` (`@/components/transactions/TxCard`), `groupTxs` (`@/lib/drilldown`), `dayHeader` (`@/components/analytics/AnalyticsView`), `Button`, `IconButton` (`@/components/ui/Button`), `Icon` (`@/components/ui/Icon`), `Money` (`@/components/ui/Money`), `FormError` (`@/components/ui/Field`), `gsap`, `Draggable` (`gsap/Draggable`).
- Produces:
  - `export function MobileWalletSheet(props: { wallet: Wallet; wallets: Wallet[]; formTypes: WalletType[]; face: { number: string; expiry: string; holder?: string } | null; maskedCard?: { number: string }; network?: CardNetwork; flipped: boolean; onFlip: () => void; onFront: () => void; error?: string; editing: boolean; onEditChange: (v: boolean) => void; onDelete: () => void; onClose: () => void; txs: TxWithCategory[]; walletName: (id: string) => string; onOpenTx: (tx: TxWithCategory) => void; positions: Holding[]; quotes: QuoteMap; quotesAt: number | null; quotesStatus: QuoteStatus; onRefreshQuotes: () => void }): JSX.Element | null`

- [ ] **Step 1: Implement `MobileWalletSheet` in `components/wallets/MobileWalletSheet.tsx`**

Detail implementasi yang harus dipenuhi:
- Gunakan `useSyncExternalStore` untuk cek client mount agar `createPortal(..., document.body)` aman untuk SSR.
- Gunakan `gsap.registerPlugin(Draggable)`.
- Kunci scroll `document.body.style.overflow = "hidden"` selama overlay aktif dan kembalikan di cleanup; dukungan tombol `Escape` (kecuali ada `<dialog open>` di atasnya) untuk menutup.
- **Animasi masuk & keluar:**
  - Backdrop `bg-black/65` fade `opacity: 0 -> 1` (`0.25s`).
  - Kartu atas `FlipCard` + bar aksi (`Tutup`, `Ubah`, `Hapus`) muncul halus (`y: 20 -> 0`, `opacity: 0 -> 1`, `0.35s`, `power3.out`).
  - Sheet bawah (`rounded-t-[24px] bg-card shadow-dialog`) masuk dari `detents.closeY` ke `detents.halfY` (`0.42s`, `power3.out`, atau instan jika `prefers-reduced-motion`).
  - Fungsi `closeWithAnimation()`: animasikan sheet turun ke `detents.closeY` dan backdrop ke `opacity: 0`, lalu panggil `onClose()`.
- **Drag 2 tahap dengan `Draggable`:**
  - `Draggable.create(sheetRef.current, { type: "y", trigger: handleRef.current, bounds: { minY: detents.fullY, maxY: detents.closeY }, inertia: false, onDragEnd() { ... } })`:
    - Di `onDragEnd` (atau `onRelease`), hitung perkiraan velocity Y dari selisih pointer/posisi terakhir, panggil `resolveSheetSnap(this.y, velocityY, detents)`:
      - `"full"` → tween `sheetRef.current` ke `y: detents.fullY`, set `snapState = "full"`.
      - `"half"` → tween `sheetRef.current` ke `y: detents.halfY`, set `snapState = "half"`.
      - `"close"` → panggil `closeWithAnimation()`.
  - Saat `editing === true`, otomatis snap sheet ke `detents.fullY` agar `WalletForm` nyaman diisi.
  - Grab handle bar (`touch-none` + tombol toggle aksesibel untuk keyboard/tap) dapat ditap untuk toggle antara `"half"` dan `"full"`.
  - Kontainer isi sheet (`overflow-y-auto overscroll-contain`) dibatasi tingginya terhadap viewport (`height: calc(100dvh - ${detents.fullY}px)`) dengan padding bawah `pb-[calc(1.5rem+env(safe-area-inset-bottom))]`.
- **Isi sheet:**
  - Jika `editing`: tampilkan tombol kembali + `Ubah Dompet` dan `<WalletForm key={wallet.id} wallet={wallet} wallets={wallets} types={formTypes} onDone={() => onEditChange(false)} />`.
  - Jika bukan `editing`:
    - Ringkasan header sheet: nama dompet + total saldo (`Money` `sensitive`).
    - Jika `wallet.type === "stock"`, tampilkan `<Portfolio ... />`.
    - Daftar `txs` dikelompokkan dengan `groupTxs(txs, "hari", "desc")` + `dayHeader` + `TxCard` (`onOpen={() => onOpenTx(x)}`), serta tautan `<Link href={`/?dompet=${wallet.id}`}>Lihat semua</Link>`. Jika `txs.length === 0`, tampilkan `"Belum ada transaksi."`.

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: 0 TypeScript errors.

- [ ] **Step 3: Commit**

```bash
git add components/wallets/MobileWalletSheet.tsx
git commit -m "feat(dompet): add draggable MobileWalletSheet with GSAP Draggable"
```

---

### Task 4: Integrasikan di `components/wallets/DompetView.tsx` & catat keputusan di Vault

**Files:**
- Modify: `components/wallets/DompetView.tsx`
- Create: `docs/knowledge/memory/dompet-hp-stack-gsap.md`
- Modify: `docs/knowledge/README.md`

**Interfaces:**
- Consumes: `MobileWalletStack` (`./MobileWalletStack`), `MobileWalletSheet` (`./MobileWalletSheet`), `useMedia("(max-width: 767px)")`.

- [ ] **Step 1: Update `DompetView.tsx` untuk cabang `phone`**

Perubahan yang harus dilakukan di `components/wallets/DompetView.tsx`:
- Pastikan ketika `setTab` dipanggil di HP, `setPick(null)` ikut dipanggil agar sheet tidak terbuka lintas tab.
- Pastikan state `picked` pada `phone === true`:
  - `const picked = insightTab ? null : phone ? (list.find((w) => w.id === pick) ?? null) : (list.find((w) => w.id === pick) ?? list[0] ?? null);`
  - Sehingga secara default di HP `picked` bernilai `null` (hanya stack tampil), sedangkan di desktop tetap `list[0]`.
- Ketika `phone === true`:
  - Tetap render `<MobileTabs value={tab} onChange={(v) => { setPick(null); setTab(v); }} options={tabs} layoutId="dompet-mobile-tab" />`.
  - Jika `insightTab`: render `<section className="rounded-[24px] bg-card p-3"><InvestInsight insight={insight} wallets={wallets} /></section>`.
  - Jika bukan `insightTab`: render `<MobileWalletStack list={list} tabKey={tab} inv={inv} networks={networks} onPick={(wid) => setPick(wid)} onMove={move} onDrop={saveOrder} />`.
  - Render `<AddWalletButton wallets={wallets} types={formTypes} investasi={inv} />` agar tombol `+` di `TabBar` HP tetap berfungsi.
  - Render bar `archivedHere` (jika `archivedHere.length > 0`).
  - Render `<MobileWalletSheet ... />` hanya ketika `current !== null` (user mengetuk salah satu kartu).
  - Pastikan `Dialog` untuk `removing` (`Hapus/Arsipkan`) dan `arc` (`Diarsipkan`) serta `receipt.node` tetap dirender (dan `archive`/`remove` memanggil `setPick(null)` sebelum/sesudah aksi agar sheet ikut tertutup bersih).
- Ketika `phone === false` (desktop): tetap render `FlipPanel`, tombol CTA bawah kolom 1, dan kolom 2 (`<section>` detail kartu + riwayat + `archivedHere`) tanpa perubahan layout.

- [ ] **Step 2: Tambah catatan memory Obsidian & tautkan di `docs/knowledge/README.md`**

Tulis `docs/knowledge/memory/dompet-hp-stack-gsap.md` (frontmatter `title/tags/type/updated`, fakta + **Why** + **How to apply**, `[[wikilink]]`) dan tautkan `[[dompet-hp-stack-gsap]]` di `docs/knowledge/README.md`.

- [ ] **Step 3: Jalankan seluruh verifikasi (`npm test`, `npm run lint`, `npm run build`)**

Run:
- `npm test` → semua unit test hijau.
- `npm run lint` → 0 error.
- `npm run build` → Next.js production build sukses tanpa error.

- [ ] **Step 4: Commit**

```bash
git add components/wallets/DompetView.tsx docs/knowledge/memory/dompet-hp-stack-gsap.md docs/knowledge/README.md
git commit -m "feat(dompet): use vertical GSAP stack and draggable history sheet on mobile"
```

---

## Self-Review Notes
- **Spec coverage:** Tab `Saving | Credits | Other` dipertahankan; tampilan default HP hanya stack vertikal + profil + tabs + bar arsip; reveal bottom-to-top + smooth scroll GSAP; klik kartu membuka overlay `FlipCard` + aksi `Ubah`/`Hapus` + sheet draggable 2-detent (`half` ↔ `full`) hingga full history; desktop tetap sama; `/investasi` ikut terakomodasi (`insightTab` dan `Portfolio`).
- **Consistency check:** Nama tipe dan fungsi di `lib/wallet-sheet.ts` (`SheetDetents`, `SheetSnap`, `sheetDetents`, `resolveSheetSnap`) konsisten antara Task 1 dan Task 3.
- **Proportion:** Rencana fokus pada batas antarmuka, tes, dan poin keputusan implementasi.
