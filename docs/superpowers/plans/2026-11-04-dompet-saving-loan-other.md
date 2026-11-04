# Dompet: Saving · Loan · Other Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Halaman Dompet punya tiga sub-menu (Saving, Loan, Other); kartu kredit dan Pay Later (tipe baru) menampilkan Limit dan Terpakai/Tersedia, dan uang Loan tidak ikut Saldo total.

**Architecture:** Aturan murni (kelompok tipe, total, pemakaian limit, konversi terpakai ↔ saldo, tab) dalam `lib/wallet-groups.ts` yang dites. Database mendapat tipe `paylater` dan kolom `credit_limit` lewat migrasi aditif; saldo tetap dihitung dari transaksi. UI dan form membaca aturan itu.

**Tech Stack:** Next.js (app router), Supabase Postgres, React, `motion/react`, Vitest, zod.

**Spec:** `docs/superpowers/specs/2026-11-04-dompet-saving-loan-other-design.md`

## Global Constraints

- UI Bahasa Indonesia; teks baru dibungkus `t()` dan ditambahkan ke `lib/i18n-en.ts` (tes i18n memeriksanya).
- Uang = rupiah utuh (`bigint`) lewat `lib/money.ts`; batas `<= 1000000000000`. Zona waktu `Asia/Jakarta`.
- Wallet hanya diarsipkan, tidak dihapus; transfer bukan pemasukan/pengeluaran.
- Saldo tidak disimpan: tetap dari view `wallet_balances`. Tidak mengubah view itu.
- Migrasi aditif ke database bersama (proyek `lunelnmwgcccapnjolht`): uji dulu di transaksi yang di-rollback; **minta izin pengguna sebelum menerapkan**. Jangan push atau deploy.
- Vitest tidak punya alias `@/`: logika yang dites hanya mengimpor relatif dan tidak mengimpor komponen.
- Sesi lain mengerjakan kaca (quick-liquid) dan menyentuh `layout.tsx`, `Nav.tsx`, `Segmented.tsx`, `AuthVisual.tsx`; file itu tidak diubah di sini. Working tree punya edit pengguna lain: baca keadaan file sebelum mengubahnya dan commit hanya file sendiri.

## Review Focus

1. Dompet Loan tidak ikut Saldo total, tetapi Other (investasi) ikut (Task 1).
2. Kartu dengan saldo positif (kelebihan bayar): Terpakai 0, bukan angka negatif; dan menyimpan form tidak membalik tandanya (Task 1, Task 3).
3. Limit kosong: tidak ada baris Tersedia; melebihi limit: Tersedia 0, bukan negatif (Task 1).
4. `?tab=` kosong atau tak dikenal membuka Saving (Task 1).
5. Migrasi: limit negatif ditolak, dompet lama tidak berubah, `paylater` bisa dipakai (Task 2).

---

### Task 1: Aturan murni, tipe, dan gaya `paylater`

**Files:**
- Create: `lib/wallet-groups.ts`
- Modify: `lib/types.ts`, `components/wallets/style.ts`, `components/ui/Icon.tsx`, `lib/i18n-en.ts`
- Test: `lib/wallet-groups.test.ts`

**Interfaces:**
- Produces (`lib/wallet-groups.ts`, hanya impor relatif dari `./types`):
  - `type WalletGroup = "saving" | "loan" | "other"`
  - `walletGroup(type: WalletType): WalletGroup`
  - `isLoan(type: WalletType): boolean`
  - `GROUP_TYPES: Record<WalletGroup, WalletType[]>` — urutan tipe: saving `["bank","ewallet","cash"]`, loan `["credit","paylater"]`, other `["investment","other"]`
  - `walletTab(v: string | null | undefined): WalletGroup` — tak dikenal → `"saving"`
  - `totalBalance(wallets: { type: WalletType; balance: number }[]): number` — jumlah saldo dompet bukan Loan
  - `loanUsage(balance: number, limit: number | null): { used: number; available: number | null }` — `used = max(0, -balance)`; `available = limit === null ? null : max(0, limit - used)`
  - `storedBalance(type: WalletType, input: number): number` — Loan: `-input`; lainnya: `input`
  - `shownBalance(type: WalletType, balance: number): number` — Loan: `max(0, -balance)`; lainnya: `balance`
- Produces (`lib/types.ts`): `WalletType` + `"paylater"`; `Wallet.credit_limit: number | null`; `WALLET_TYPE_LABEL` dengan `bank: "Debit"`, `paylater: "Pay Later"`.

- [ ] **Step 1: Write the failing tests** (`wallet-groups.test.ts`):
  - `walletGroup`: `bank`, `cash`, `ewallet` → `"saving"`; `credit`, `paylater` → `"loan"`; `investment`, `other` → `"other"`. `isLoan("credit")` dan `isLoan("paylater")` benar, `isLoan("bank")` salah.
  - `GROUP_TYPES.loan` sama dengan `["credit","paylater"]`; setiap tipe muncul tepat sekali di seluruh `GROUP_TYPES`.
  - `walletTab("loan")` → `"loan"`, `"other"` → `"other"`, `"saving"` → `"saving"`; `undefined`, `null`, `""`, `"x"` → `"saving"`.
  - `totalBalance([{type:"bank",balance:1000},{type:"investment",balance:500},{type:"credit",balance:-300},{type:"paylater",balance:-200}])` → `1500`; daftar kosong → `0`.
  - `loanUsage(-300, 1000)` → `{used:300, available:700}`; `loanUsage(0, 1000)` → `{used:0, available:1000}`; `loanUsage(-1500, 1000)` → `{used:1500, available:0}`; `loanUsage(200, 1000)` (kelebihan bayar) → `{used:0, available:1000}`; `loanUsage(-300, null)` → `{used:300, available:null}`.
  - `storedBalance("credit", 300)` → `-300`; `storedBalance("bank", 300)` → `300`; `storedBalance("credit", 0)` → `0` (bukan `-0`; gunakan `Object.is`-aman: `expect(Object.is(storedBalance("credit",0),0)).toBe(true)`). `shownBalance("credit", -300)` → `300`; `shownBalance("paylater", 200)` → `0`; `shownBalance("bank", -50)` → `-50`.
- [ ] **Step 2: Run** `npx vitest run lib/wallet-groups.test.ts` — Expected: FAIL (modul belum ada).
- [ ] **Step 3: Implement** `lib/wallet-groups.ts` sesuai Interfaces; perbarui `lib/types.ts`, tambah `paylater` ke `WALLET_ICON` (ikon `schedule`) dan `DEFAULT_COLOR` (`teal`) di `components/wallets/style.ts`, daftarkan ikon `schedule` (react-feather `Clock`) di peta `components/ui/Icon.tsx`, dan tambahkan "Debit" dan "Pay Later" ke `lib/i18n-en.ts`.
- [ ] **Step 4: Run** `npx vitest run lib/wallet-groups.test.ts` lalu `npx tsc --noEmit` — Expected: PASS; `tsc` bersih (setiap `Record<WalletType, …>` sudah punya `paylater`). Bila tes lain memakai label "Bank", sesuaikan ke "Debit".
- [ ] **Step 5: Commit** `feat: wallet groups, Pay Later type and loan usage rules`.

---

### Task 2: Migrasi database (uji lalu, dengan izin, terapkan)

**Files:**
- Create: `supabase/migrations/20261104100000_wallet_type_paylater.sql`, `supabase/migrations/20261104100100_wallet_credit_limit.sql`

**Interfaces:**
- Produces: nilai enum `public.wallet_type` `'paylater'` (setelah `'credit'`); kolom `public.wallets.credit_limit bigint` boleh kosong dengan check `credit_limit is null or (credit_limit >= 0 and credit_limit <= 1000000000000)`.

- [ ] **Step 1: Write migrations** — berkas pertama hanya `alter type … add value if not exists 'paylater' after 'credit'`; berkas kedua `alter table public.wallets add column credit_limit bigint check (…)` (komentar bahwa hanya dipakai oleh `credit` dan `paylater`).
- [ ] **Step 2: Verify di transaksi yang di-rollback** lewat Supabase `execute_sql` (proyek `lunelnmwgcccapnjolht`; satu pernyataan yang berakhir dengan `raise exception` agar semua otomatis dibatalkan; jalankan dalam dua langkah karena nilai enum baru tidak bisa dipakai di transaksi yang sama — uji enum dalam run terpisah setelah `alter type`). **Minta izin pengguna sebelum menyentuh proyek.** Skenario yang diharapkan: kolom ada dan bernilai `NULL` untuk dompet yang sudah ada; `credit_limit = -1` ditolak check; `credit_limit = 5000000` diterima; dompet baru bertipe `paylater` bisa dibuat; jumlah dompet lama tidak berubah.
- [ ] **Step 3: Apply** (setelah izin) dengan `apply_migration` untuk kedua berkas (nama `wallet_type_paylater` dan `wallet_credit_limit`), lalu cek kolom dan nilai enum ada; jalankan `get_advisors` (security) dan pastikan tidak ada temuan baru.
- [ ] **Step 4: Commit** `feat: paylater wallet type and credit_limit column`.

---

### Task 3: Data, validasi, dan simpan

**Files:**
- Modify: `lib/queries.ts`, `lib/validation.ts`, `lib/actions/wallets.ts`
- Test: `lib/validation.test.ts`

**Interfaces:**
- Consumes: `isLoan`, `storedBalance` (Task 1); kolom `credit_limit` (Task 2).
- Produces: `getWallets` mengembalikan `credit_limit: number | null`; `walletSchema` menerima `type: "paylater"` dan field `credit_limit` (rupiah ≥ 0 atau `""` → `null`); `saveWallet` menyimpan dompet Loan dengan saldo `-terpakai` dan `credit_limit`, dan dompet non-Loan dengan `credit_limit = null`.

- [ ] **Step 1: Write the failing tests** di `validation.test.ts`: `walletSchema.safeParse({ name:"Kartu A", type:"paylater", balance:"" })` sukses; `credit_limit:""` → `null`; `credit_limit:"5000000"` → `5000000`; `credit_limit:"-1"` gagal; `type:"bukan-tipe"` gagal.
- [ ] **Step 2: Run** `npx vitest run lib/validation.test.ts` — Expected: FAIL pada `paylater` dan `credit_limit`.
- [ ] **Step 3: Implement** — `walletSchema.type` + `"paylater"` dan `credit_limit` (`z.union([z.literal("").transform(() => null), rupiah(0)])`, default `null`); `getWallets` memilih `credit_limit` dan memetakannya ke angka atau `null`; `saveWallet`: `const stored = storedBalance(fields.type, balance)` dipakai untuk `initial_balance` (membuat) dan `set_wallet_balance` (mengubah), `credit_limit` hanya bila `isLoan(fields.type)` (selain itu `null`), dan `CARD_TYPES` tetap `["bank","credit"]`.
- [ ] **Step 4: Run** `npx vitest run lib/validation.test.ts` lalu seluruh `npx vitest run` — Expected: PASS (seluruh suite hijau); `npx tsc --noEmit` bersih.
- [ ] **Step 5: Commit** `feat: credit limit and loan balance on wallet save`.

---

### Task 4: Halaman Dompet, kartu, dan form

**Files:**
- Modify: `app/(app)/dompet/page.tsx`, `components/wallets/WalletCard.tsx`, `components/wallets/WalletFace.tsx`, `components/wallets/WalletForm.tsx`, `lib/i18n-en.ts`
- Create: `components/wallets/WalletTabs.tsx`

**Interfaces:**
- Consumes: `walletGroup`, `GROUP_TYPES`, `walletTab`, `totalBalance`, `loanUsage`, `shownBalance`, `isLoan` (Task 1); `Wallet.credit_limit` (Task 3).
- Produces: `WalletTabs({ wallets, loanUsed }: { wallets: Wallet[]; loanUsed: number })` — segmen kaca Saving | Loan | Other, tab dari `?tab=` (`useSearchParams`, ditulis dengan `history.replaceState`), merender `WalletStacks` dengan dompet kelompok aktif; `WalletStacks` memakai `GROUP_TYPES` untuk urutan tipe.

- [ ] **Step 1: Halaman** — `dompet/page.tsx`: `total = totalBalance(active)`, teks "dari N dompet aktif" menghitung dompet non-Loan; ganti `<WalletStacks>` dengan `<WalletTabs>`; ringkasan **Total terpakai** (jumlah `loanUsage(w.balance, w.credit_limit).used` dompet Loan aktif) tampil di tab Loan; di daftar Diarsipkan dompet Loan bertuliskan "Terakhir terpakai" dengan `shownBalance`.
- [ ] **Step 2: `WalletTabs` dan `WalletStacks`** — `WalletStacks` mengurutkan kantong menurut `GROUP_TYPES` dari tab aktif; header kantong Loan menampilkan jumlah terpakai (bukan jumlah saldo).
- [ ] **Step 3: `WalletFace`** — untuk tipe Loan label kanan atas "Limit" bernilai `credit_limit` ("Belum diisi" bila `null`) dan satu baris kecil "Terpakai Rp X · Tersedia Rp Y" (Tersedia dihilangkan bila limit `null`); dompet lain tidak berubah. `Face` menerima `credit_limit?: number | null`.
- [ ] **Step 4: `WalletForm`** — untuk tipe Loan, ganti "Saldo saat ini" dengan dua kolom "Limit" (`name="credit_limit"`) dan "Terpakai saat ini" (`name="balance"`, nilai awal `shownBalance`), pratinjau kartu memakai nilai yang diketik; tipe `paylater` tidak menampilkan data kartu.
- [ ] **Step 5: Verify** — `npx tsc --noEmit`, `npx vitest run` (seluruh suite hijau), `npm run build` sukses; semua string baru ada di `lib/i18n-en.ts`.
- [ ] **Step 6: Commit** `feat: Saving/Loan/Other tabs on Dompet and limit-based loan cards`.

---

### Task 5: Dokumentasi

**Files:**
- Modify: `docs/knowledge/database.md`, `docs/knowledge/screens.md`, `docs/knowledge/memory/session-handoff.md`, `docs/knowledge/README.md`
- Create: `docs/knowledge/memory/dompet-saving-loan-other.md`

- [ ] **Step 1: Tulis** catatan memori (frontmatter `title/tags/type/updated`; fakta + **Why** + **How to apply**; `[[wikilink]]`): kelompok tipe, aturan Saldo total (Loan tidak ikut), Limit/Terpakai/Tersedia, saldo Loan disimpan negatif; perbarui `database.md` (tipe `paylater`, kolom `credit_limit`), bagian Dompet di `screens.md`, satu baris di `session-handoff.md`, dan tautan di `README.md`.
- [ ] **Step 2: Commit** `docs: Dompet Saving/Loan/Other notes`.
