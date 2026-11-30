# Catat Receipt Print Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the Catat transaction success confirmation into a themed thermal receipt card with an upward bottom-to-top printing animation that replaces the save spinner, scoped inline to the desktop left Catat panel (`CatatFlip`) and desktop/mobile dialogs.

**Architecture:** Extract deterministic receipt serial/timestamp/barcode generation into a tested pure helper (`lib/receipt-code.ts`), replace the full-screen blue portal in `SavedScreen.tsx` with a themed upward-printing receipt stage mounted inside the nearest `[data-catat-stage]` container (`FlipPanel` back face or `Dialog` panel), and connect `TxForm`/`TransferForm` → `CatatFlow` → `QuickAdd` (`CatatButton`) so saving immediately starts printing and swaps the desktop bottom button from `Simpan` → `Mencetak…` → `Tutup` / `Tambah lagi`.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS v4 (semantic `--c-*` tokens), `motion/react`, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-catat-receipt-print-design.md`

## Global Constraints

- UI copy in Bahasa Indonesia with every literal `t("...")` key present in `lib/i18n-en.ts` (enforced by `lib/i18n.test.ts`).
- Brand name is `TaMoney`; money formatted via `Money` (`tabular-nums`, whole rupiah); timezone `Asia/Jakarta`.
- Light/dark theme tokens only (`bg-surface`, `bg-card`, `bg-inset`, `text-on-surface`, `text-on-surface-variant`, `border-outline`, `primary`, `positive`); radius values from `docs/knowledge/design-system.md`.
- Animations via `motion/react` (`transform`/`opacity` only), respecting `useReducedMotion()`.
- Failed save must return to the form without losing typed inputs.
- Edit transaction flow (`TxActions` → `TxForm` with `initial`) must remain unchanged.

## Review Focus

1. **Fast server response (<150ms):** Receipt must still animate smoothly upward from bottom (`y: 100%`) to rest (`y: 0%`) rather than snapping in.
2. **Server error during save (e.g., network/attachment failure):** Form stays mounted underneath; receipt retracts back to `idle`, form reappears with all user inputs intact and `FormError` visible.
3. **Transfer vs Expense/Income receipts:** Transfer shows Dari → Ke wallet badges without category; Expense/Income shows category + tint icon + wallet + optional note/attachments/reimburse.
4. **Compact desktop viewport / mobile safe-area:** Receipt scrolls cleanly inside the panel once printed without clipping actions or colliding with mobile `DialogFooter` (`SlideToSave` portal hidden while printing/done).
5. **Reduced motion & keyboard/Esc:** `useReducedMotion()` disables vertical slide (fade only); `inert` keeps focus off hidden form; `Escape` is ignored while `printing` and closes cleanly when `done`.

---

### Task 1: Pure receipt code, WIB timestamp & barcode SVG helper (`lib/receipt-code.ts`)

**Files:**
- Create: `lib/receipt-code.ts`
- Test: `lib/receipt-code.test.ts`

**Interfaces:**
- Produces:
  - `export type ReceiptMeta = { code: string; serial: string; stamp: string }`
  - `export type BarcodeBar = { x: number; w: number }`
  - `export function receiptMeta(input: { kind: string; amount: number; date?: string; now?: Date }): ReceiptMeta`
  - `export function barcodeBars(serial: string, width?: number): BarcodeBar[]`

- [ ] **Step 1: Write failing unit tests in `lib/receipt-code.test.ts`**

Test cases:
- Deterministic `code` (`/^TM-\d{4}$/`), `serial` (`/^TM-\d{6}-\d{4}-\d{4}$/`), and `Asia/Jakarta` `stamp` (`DD.MM.YYYY HH:mm`) for a fixed UTC `Date` (e.g. `2026-11-30T12:24:00Z` → `30.11.2026 19:24` WIB and `TM-261130-1924-...`).
- Different amounts/kinds produce distinct codes for the same timestamp.
- `barcodeBars(serial, 220)` returns non-empty array of bars with positive widths, strictly increasing `x`, all within `[0, 220]`, deterministic for same serial, and handles empty string without throwing.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/receipt-code.test.ts`
Expected: FAIL because `lib/receipt-code.ts` does not exist.

- [ ] **Step 3: Implement `lib/receipt-code.ts`**

Format `Asia/Jakarta` parts via `Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", ... })`, hash `${kind}:${amount}:${date ?? ""}:${stamp}` with a small FNV-1a/djb2 hash modulo 10000 zero-padded to 4 digits, and build deterministic barcode bars with start/stop guards scaled to `width` (default `220`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/receipt-code.test.ts`
Expected: PASS.

---

### Task 2: Redesign `SavedScreen.tsx` as upward-printing themed receipt

**Files:**
- Modify: `components/transactions/SavedScreen.tsx`

**Interfaces:**
- Consumes: `receiptMeta`, `barcodeBars` from `@/lib/receipt-code`; `Saved`, `SavedWallet` from `./QuickPicks`
- Produces:
  - `export type CatatPhase = "idle" | "printing" | "done"`
  - `export function SavedScreen(props: { result: Saved; phase: "printing" | "done"; inline?: boolean; onMore: () => void; onClose: () => void }): JSX.Element`

- [ ] **Step 1: Implement `SavedScreen` with upward thermal printer motion and receipt anatomy**
  - Outer container: `absolute inset-0 z-20 flex flex-col overflow-hidden bg-surface text-on-surface` (with `pt-[env(safe-area-inset-top)]` when `!inline`).
  - Header bar: status label (`Mencetak struk…` vs `Struk transaksi`) and `IconButton` close (`×`, disabled/hidden while `printing`).
  - Print stage (`min-h-0 flex-1`): clips paper during `printing` (`overflow-hidden`), scrolls once `done` (`overflow-y-auto`), with a recessed bottom printer-slot indicator strip (`bg-on-surface/10` + subtle status dot that stops pulsing when `done`).
  - Motion paper wrapper (`motion.div`):
    - `initial={reduce ? { opacity: 0 } : { y: "100%" }}`
    - While `phase === "printing"`: feeds upward in stepped keyframes `y: ["94%", "76%", "62%", "50%", "42%"]` (`duration: 1.8, ease: "easeOut"`).
    - When `phase === "done"`: finishes feeding smoothly to `y: "0%"` (`duration: 0.55, ease: [0.22, 1, 0.36, 1]`).
    - `exit={reduce ? { opacity: 0 } : { y: "100%", opacity: 0 }}` (`duration: 0.25`).
  - Paper card (`rounded-[20px] bg-card ring-1 ring-outline/40`):
    - Header: `/icons/logo.png` (24px) + `TaMoney` left; `Struk #{code}` + `{stamp}` right.
    - Status heading (`Mencetak struk…` / `Transaksi tercatat!`) + kind-specific subtitle.
    - Ticket perforation divider: left & right `size-5` semicircular notches in `bg-surface` + `border-t border-dashed border-outline`.
    - Details: Transfer (`Dari → Ke` wallet badges + optional note) OR Expense/Income (category tint badge + name + optional note).
    - Summary box (`rounded-[14px] bg-inset p-4`): bold `Total` + `Money` (`text-positive` for income), plus metadata rows (`Jenis`, `Dompet` for non-transfer, `Tanggal`, `Waktu` WIB, optional `Lampiran`, optional `Reimburse`).
    - Decorative SVG barcode (`barcodeBars(meta.serial)`) + tabular serial text underneath.
  - Footer (only when `!inline`): fades in on `phase === "done"` with `Tambah lagi` (`bg-primary`) and `Tutup` (`bg-card`) buttons respecting mobile safe-area bottom padding.

---

### Task 3: Add stage hosts and wire printing state across forms, `CatatFlow`, and `QuickAdd`

**Files:**
- Modify: `components/ui/FlipPanel.tsx`
- Modify: `components/ui/Dialog.tsx`
- Modify: `components/transactions/TxForm.tsx`
- Modify: `components/wallets/TransferForm.tsx`
- Modify: `components/transactions/CatatFlow.tsx`
- Modify: `components/shell/QuickAdd.tsx`

**Interfaces:**
- `FlipPanel` back face + `Dialog` mobile `fullMobile` & desktop panels add `data-catat-stage` attribute.
- `TxForm` and `TransferForm` add optional `onSaving?: (draft: Saved | null) => void` and `hideSave?: boolean`.
  - On valid submit: call `onSaving?.(last.current)` before `onSubmit(e)`.
  - On `state.error`: call `onSaving?.(null)` via `useEffect`.
  - Pass `hidden={pad || hideSave}` to `SlideToSave`.
- `CatatFlow` adds optional `onPhase?: (phase: CatatPhase) => void`:
  - Tracks `phase: CatatPhase` (`"idle" | "printing" | "done"`) and `draftSaved: Saved | null`.
  - Resolves portal host via `anchor.current?.closest("[data-catat-stage]") ?? document.body`.
  - Keeps `TxForm` mounted (visually hidden + `inert` while `phase !== "idle"`) so failed saves preserve form values and show `FormError`.
  - Passes `inline={external}` to `SavedScreen`.
- `QuickAdd` tracks `phase: CatatPhase` + `againInline`:
  - `Esc` handler closes inline panel unless `dialog[open]` or `phase === "printing"`.
  - `CatatButton` when `c.inline`:
    - `phase === "idle"` → `Simpan` submit button (`form="catat-form"`).
    - `phase === "printing"` → disabled `Mencetak struk…` button (no spinner).
    - `phase === "done"` → side-by-side `Tutup` + `+ Tambah lagi` buttons.

- [ ] **Step 1: Add `data-catat-stage` to `FlipPanel.tsx` and `Dialog.tsx`**
- [ ] **Step 2: Add `onSaving` & `hideSave` to `TxForm.tsx` and `TransferForm.tsx`**
- [ ] **Step 3: Update `CatatFlow.tsx` to manage `idle → printing → done` inline inside `[data-catat-stage]`**
- [ ] **Step 4: Update `QuickAdd.tsx` so `CatatButton` adapts across `idle / printing / done` and `Esc` respects `printing`**

---

### Task 4: i18n, knowledge memory update, and full verification

**Files:**
- Modify: `lib/i18n-en.ts`
- Modify: `docs/knowledge/memory/loading-lottie.md` (note `SavedScreen` moved from dancing piggy to printed receipt)
- Create: `docs/knowledge/memory/struk-cetak-catat.md` & link in `docs/knowledge/README.md`

- [ ] **Step 1: Add English translations in `lib/i18n-en.ts` for all new `t("...")` strings**
- [ ] **Step 2: Update knowledge vault memory docs**
- [ ] **Step 3: Run full test suite & production build**
  - Run: `npm test` → Expected: all tests pass (including `lib/receipt-code.test.ts` and `lib/i18n.test.ts`).
  - Run: `npm run build` → Expected: TypeScript + Next.js production build succeeds with 0 errors.
