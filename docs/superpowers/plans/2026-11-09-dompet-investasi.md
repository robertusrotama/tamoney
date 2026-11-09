# Dompet Investasi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dompet Investasi Pasif + Aktif: posisi saham manual, beli/jual yang menggerakkan buying power, untung/rugi terhadap harga pasar yang tertunda ±15 menit dan gratis.

**Architecture:** `wallet_type` dapat nilai `stock`; dompet `stock` menunjuk `funding_wallet_id` (buying power). Tabel `holdings` menyimpan posisi (lembar, harga rata-rata, harga terakhir). Beli/jual = RPC atomik yang meng-upsert posisi dan mencatat transfer. Harga dari Yahoo Finance lewat satu modul + route `/api/harga`, di-poll klien saat bursa buka. Nilai dompet `stock` = Σ posisi, dimasukkan ke `Wallet.balance` di `getWallets` sehingga `totalBalance` tidak berubah.

**Tech Stack:** Next.js (App Router, server actions), Supabase (Postgres, RLS, RPC), zod 4, vitest, `motion/react`.

**Spec:** `docs/superpowers/specs/2026-11-09-dompet-investasi-design.md`

## Global Constraints

- UI Bahasa Indonesia; setiap literal `t("…")`/`k="…"` baru wajib punya padanan di `lib/i18n-en.ts` (dicek `lib/i18n.test.ts`), placeholder `{x}` identik.
- Uang = rupiah utuh `bigint` via `lib/money.ts` (`formatRupiah`); zona waktu `Asia/Jakarta`.
- Transfer bukan pemasukan/pengeluaran; dompet hanya diarsipkan, tidak dihapus.
- Satuan: input/tampilan **lot** (1 lot = 100 lembar), disimpan **lembar**; harga per lembar; hanya saham BEI, kode `^[A-Z]{4,5}$`.
- Animasi pakai `motion/react`, bukan CSS transition; gaya kode skill Ponytail (perubahan terkecil); desain mengikuti `docs/knowledge/design-system.md`.
- Commit **hanya bila user meminta**; repo punya banyak perubahan lain yang belum di-commit, jadi stage hanya file task ini, jangan `git add -A`. Langkah "Commit" di bawah dijalankan hanya setelah user setuju.
- Satu-satunya proyek Supabase (`lunelnmwgcccapnjolht`) adalah produksi: **minta persetujuan user sebelum Task 2 menerapkan migrasi**. Supabase MCP butuh diautentikasi lewat `/mcp`.

## Review Focus

- Jual lebih dari kepemilikan, dan jual semua (baris posisi hilang) — dites manual di Task 7 lewat UI.
- Satu kode tak dikenal/gagal diambil tidak boleh menggagalkan kode lain (`fetchQuotes` parsial) — tes di Task 4.
- Harga rata-rata dengan pembagian tak bulat dan beli dari posisi kosong — tes di Task 1.
- Input kotor: kode `" bbca "` (huruf kecil, spasi), `lots` 0/desimal, harga 0/negatif — tes skema di Task 5.
- Harga belum pernah ada (`last_price` null) dan pasar tutup/akhir pekan: nilai jatuh ke `avg_price`, `isMarketOpen` false — tes di Task 1.
- Dompet buying power diarsipkan saat beli — RPC menolak (Task 2, dicek di Task 7).

## File Structure

| File | Tanggung jawab |
|---|---|
| `lib/portfolio.ts` (+test) | Rumus murni: lot↔lembar, harga rata-rata, nilai, ringkasan, label untung/rugi, `SYMBOL_RE` |
| `lib/market-hours.ts` (+test) | `isMarketOpen` |
| `lib/stock-price.ts` (+test) | Parsing respons Yahoo + `fetchQuotes` |
| `app/api/harga/route.ts` | Endpoint harga (login wajib, cache 60 dtk, simpan `last_price`) |
| `supabase/migrations/20261112000000_wallet_type_stock.sql`, `…20261112010000_holdings.sql` | Enum, kolom, tabel, RPC |
| `lib/types.ts`, `lib/wallet-groups.ts`, `components/wallets/style.ts`, `lib/validation.ts` | Tipe `stock`, label, ikon, skema |
| `lib/actions/holdings.ts` | beli/jual/ubah/hapus posisi |
| `lib/actions/wallets.ts`, `lib/queries.ts` | simpan dompet `stock`; `getHoldings`; nilai portofolio di `getWallets` |
| `components/wallets/{WalletForm,WalletFace}.tsx`, `DompetView.tsx`, `app/(app)/dompet/page.tsx` | Form, kartu, panel |
| `components/wallets/Portfolio.tsx`, `HoldingForm.tsx`, `useQuotes.ts` | Daftar posisi, form tambah/beli/jual/ubah, hook harga |

---

### Task 1: Rumus portofolio dan jam bursa

**Files:**
- Create: `lib/portfolio.ts`, `lib/portfolio.test.ts`, `lib/market-hours.ts`, `lib/market-hours.test.ts`
- Modify: `lib/types.ts` (tambah `Holding`)

**Interfaces:**
- Produces (`lib/types.ts`): `export type Holding = { id: string; wallet_id: string; symbol: string; shares: number; avg_price: number; last_price: number | null; last_price_at: string | null }`
- Produces (`lib/portfolio.ts`): `LOT = 100`; `SYMBOL_RE = /^[A-Z]{4,5}$/`; `lotsToShares(lots: number): number`; `tradeAmount(lots: number, price: number): number` (= lots·100·price); `averagePrice(oldShares: number, oldAvg: number, addShares: number, price: number): number` (rata-rata tertimbang, `Math.round`; `oldShares` 0 → `price`); `positionValue(h: Pick<Holding,"shares"|"avg_price"|"last_price">, live?: number | null): number` (harga = `live ?? last_price ?? avg_price`); `portfolioSummary(hs: Holding[], live?: Record<string, number>): { value: number; cost: number; pl: number; plPct: number | null }` (`plPct` dibulatkan 2 desimal, null bila cost 0); `plLabel(pl: number, plPct: number | null): string`.
- Produces (`lib/market-hours.ts`): `isMarketOpen(now?: Date): boolean` — Senin–Jumat 09:00–16:15 WIB.

- [ ] **Step 1: Tulis tes gagal** `lib/portfolio.test.ts`: `averagePrice(0, 0, 500, 9000) === 9000`; `averagePrice(500, 9000, 500, 10000) === 9500`; `averagePrice(300, 9000, 100, 9001) === 9000` (pembulatan: 9000.25 → 9000); `positionValue` memakai `live`, lalu `last_price`, lalu `avg_price` bila keduanya null/undefined; `portfolioSummary` dua posisi dengan satu `last_price` null → `{value, cost, pl, plPct}` yang dihitung tangan, dan `cost 0` → `plPct === null`; `plLabel(1250000, 3.2) === "+Rp 1.250.000 (+3,2%)"`, `plLabel(-50000, -1) === "-Rp 50.000 (-1%)"`, `plLabel(0, 0) === "Rp 0 (0%)"`, `plLabel(5, null) === "+Rp 5"`; `SYMBOL_RE` menolak `"bbca"`, `"BB"`, `"BBCA1"`, menerima `"BBCA"`, `"GOTOW"`.
- [ ] **Step 2: Tulis tes gagal** `lib/market-hours.test.ts` (waktu dibuat dari UTC; WIB = UTC+7): Senin 2026-11-09 10:00 WIB (`03:00Z`) → true; Senin 08:59 WIB → false; Senin 16:15 → true, 16:16 → false; Sabtu 2026-11-14 10:00 WIB → false; Minggu → false.
- [ ] **Step 3: Jalankan** `npx vitest run lib/portfolio.test.ts lib/market-hours.test.ts` → FAIL (modul belum ada).
- [ ] **Step 4: Implementasi** sesuai Interfaces. `plLabel` memakai `formatRupiah` dari `lib/money.ts` untuk angka, tanda `+` untuk pl > 0, koma sebagai pemisah desimal persen. `isMarketOpen` menghitung hari dan menit dalam WIB dari `now.getTime() + 7h` dengan `getUTCDay/getUTCHours/getUTCMinutes` (tanpa `Intl`).
- [ ] **Step 5: Jalankan** perintah Step 3 → PASS.
- [ ] **Step 6: Commit** (setelah user setuju) `git add lib/portfolio.ts lib/portfolio.test.ts lib/market-hours.ts lib/market-hours.test.ts lib/types.ts`.

---

### Task 2: Migrasi database (enum, kolom, tabel, RPC)

**Files:**
- Create: `supabase/migrations/20261112000000_wallet_type_stock.sql`, `supabase/migrations/20261112010000_holdings.sql`

**Interfaces:**
- Produces: enum `wallet_type` + `'stock'`; `wallets.funding_wallet_id`; tabel `holdings`; RPC `holding_buy(p_wallet uuid, p_symbol text, p_lots bigint, p_price bigint, p_use_buying_power boolean, p_occurred_at timestamptz) returns void`; `holding_sell(p_holding uuid, p_lots bigint, p_price bigint, p_occurred_at timestamptz) returns void`. Pesan error RPC (dipetakan di Task 5): `'jumlah jual melebihi kepemilikan'`, `'dompet saham tidak valid'`, `'dompet buying power diarsipkan'`, `'posisi tidak ditemukan'`.

- [ ] **Step 1: File 1** hanya `alter type public.wallet_type add value if not exists 'stock' after 'investment';` (nilai enum baru tidak boleh dipakai dalam transaksi yang sama, karena itu dua file; pola sama dengan `20261030004000_wallet_type_investment.sql`).
- [ ] **Step 2: File 2, skema.** `wallets.funding_wallet_id uuid` dengan FK komposit `(funding_wallet_id, user_id) → wallets (id, user_id) on delete restrict` (pemilik terjamin di DB, lebih kuat dari spec yang menyerahkannya ke server action) dan check `(type = 'stock') = (funding_wallet_id is not null)`. Tabel `holdings` persis spec: `symbol text check (symbol ~ '^[A-Z]{4,5}$')`, `shares bigint check (shares > 0)`, `avg_price bigint check (avg_price > 0)`, `last_price bigint`, `last_price_at timestamptz`, FK `(wallet_id, user_id) → wallets (id, user_id) on delete restrict`, unik `(wallet_id, symbol)`, index FK `(wallet_id, user_id)` dan `(user_id)`, RLS `user_id = (select auth.uid())` `for all to authenticated`, `revoke all from anon`, `grant select, insert, update, delete to authenticated` (ikuti pola `wallet_balance_adjustments`).
- [ ] **Step 3: File 2, RPC** (`security invoker`, `set search_path = ''`, `revoke execute … from public, anon`, `grant … to authenticated`, gaya `set_wallet_balance`/`process_auto_debits`). `holding_buy`: kunci dompet `for update`; tolak bila bukan `stock` atau diarsipkan (`'dompet saham tidak valid'`); upsert posisi (harga rata-rata tertimbang `round((s0*a0 + s1*p)::numeric / (s0+s1))`); bila `p_use_buying_power`: tolak bila dompet pendanaan diarsipkan (`'dompet buying power diarsipkan'`), lalu `insert into transactions (kind 'transfer', amount lots*100*price, wallet_id funding, to_wallet_id p_wallet, note 'Beli BBCA 5 lot @9.000', occurred_at)`. Format ribuan titik: `replace(to_char(p_price, 'FM999,999,999,999'), ',', '.')`. `holding_sell`: kunci baris posisi (`'posisi tidak ditemukan'`), tolak `p_lots*100 > shares` (`'jumlah jual melebihi kepemilikan'`), catat transfer `stock → funding` sebesar `lots*100*price` dengan note `'Jual BBCA 5 lot @9.500'`, kurangi `shares` (harga rata-rata tetap) atau hapus baris bila habis.
- [ ] **Step 4: Minta persetujuan user**, lalu terapkan kedua file berurutan lewat Supabase MCP `apply_migration` (nama = nama file tanpa `.sql`).
- [ ] **Step 5: Verifikasi.** MCP `execute_sql`: `select unnest(enum_range(null::public.wallet_type))` memuat `stock`; `select count(*) from public.holdings` = 0; `select proname from pg_proc where proname in ('holding_buy','holding_sell')` → 2 baris. MCP `get_advisors` (security + performance) tidak menambah temuan baru untuk `holdings`/RPC. (Perilaku RPC diuji lewat UI di Task 7: tanpa sesi `auth.uid()` RLS menolak semua.)
- [ ] **Step 6: Commit** (setelah user setuju) kedua file migrasi.

---

### Task 3: Tipe `stock`, label, ikon, grup, skema dompet

**Files:**
- Modify: `lib/types.ts`, `lib/wallet-groups.ts`, `lib/wallet-groups.test.ts`, `components/wallets/style.ts`, `lib/validation.ts`, `lib/validation.test.ts`, `lib/i18n-en.ts`

**Interfaces:**
- Consumes: `Holding` (Task 1).
- Produces: `WalletType` + `"stock"`; `WALLET_TYPE_LABEL.investment = "Investasi Pasif"`, `.stock = "Investasi Aktif"`; `Wallet` + `funding_wallet_id: string | null` dan `invested: number | null` (modal; hanya `stock`); `GROUP_TYPES.other = ["investment", "stock", "other"]`; `walletGroup("stock") === "other"`; `walletSchema` menerima `type: "stock"` dan field `funding_wallet_id` (uuid; wajib untuk `stock`, di tipe lain diabaikan jadi `null`).

- [ ] **Step 1: Tulis tes gagal.** `wallet-groups.test.ts`: `walletGroup("stock") === "other"`, `isLoan("stock") === false`, `GROUP_TYPES.other` sama dengan `["investment","stock","other"]` (ubah ekspektasi lama). `validation.test.ts`: `walletSchema` untuk `{name:"Ajaib Saham", type:"stock"}` tanpa `funding_wallet_id` gagal dengan pesan `"Pilih dompet buying power"`; dengan uuid valid sukses dan `balance` 0; `type:"cash"` dengan `funding_wallet_id` terisi → hasil `funding_wallet_id === null`.
- [ ] **Step 2: Jalankan** `npx vitest run lib/wallet-groups.test.ts lib/validation.test.ts` → FAIL.
- [ ] **Step 3: Implementasi.** `types.ts`/`wallet-groups.ts`/`style.ts` (`WALLET_ICON.stock = "show_chart"`, `DEFAULT_COLOR.stock = "teal"`) sesuai Interfaces; `defaultTypeForTab` tetap `investment` untuk tab other. `walletSchema`: tambah `"stock"` ke enum dan field `funding_wallet_id` opsional, lalu `.superRefine`/`.transform` untuk aturan wajib-hanya-untuk-stock dan di-null-kan di tipe lain.
- [ ] **Step 4: i18n.** Tambah di `lib/i18n-en.ts`: `"Investasi Pasif": "Passive Investment"`, `"Investasi Aktif": "Active Investment"`, `"Pilih dompet buying power": "Choose a buying power wallet"`.
- [ ] **Step 5: Jalankan** `npx vitest run` → semua PASS; `npx tsc --noEmit` → tidak ada error baru (semua `Record<WalletType, …>` terisi).
- [ ] **Step 6: Commit** (setelah user setuju) file-file di atas.

---

### Task 4: Sumber harga dan route `/api/harga`

**Files:**
- Create: `lib/stock-price.ts`, `lib/stock-price.test.ts`, `app/api/harga/route.ts`

**Interfaces:**
- Consumes: `SYMBOL_RE`, `isMarketOpen`.
- Produces: `export type Quote = { price: number; at: string }` (`at` ISO); `parseChart(json: unknown): Quote | null`; `fetchQuotes(symbols: string[]): Promise<Record<string, Quote>>` (hanya yang berhasil; maks 20 kode valid; kode tak valid dibuang). Route `GET /api/harga?s=BBCA,TLKM` → `200 { quotes: Record<string, Quote>, open: boolean }`, `401` bila belum login, `400` bila tak ada kode valid.

- [ ] **Step 1: Uji endpoint nyata dulu** (satu kali, tanpa kode produk): `curl -s -A "Mozilla/5.0" "https://query1.finance.yahoo.com/v8/finance/chart/BBCA.JK?interval=1d&range=1d"` → JSON memuat `chart.result[0].meta.regularMarketPrice` dan `regularMarketTime`. Bila gagal/berbeda, **berhenti dan laporkan ke user** sebelum memilih sumber pengganti; simpan respons ringkas sebagai fixture di Step 2.
- [ ] **Step 2: Tulis tes gagal** `lib/stock-price.test.ts` (fixture dari Step 1, `fetch` dimock dengan `vi.stubGlobal`): `parseChart` fixture BBCA → `{price: <bulat>, at: <ISO>}`; `parseChart({})`, `parseChart({chart:{result:null}})`, harga `0`/`null` → `null`; `fetchQuotes(["BBCA","TLKM","XXXX"])` dengan `fetch` kedua gagal (reject) dan ketiga `404` → hanya `BBCA` ada di hasil; `fetchQuotes(["bbca","B"])` tidak memanggil `fetch` sama sekali dan mengembalikan `{}`.
- [ ] **Step 3: Jalankan** `npx vitest run lib/stock-price.test.ts` → FAIL.
- [ ] **Step 4: Implementasi `lib/stock-price.ts`.** `Promise.allSettled` per kode ke `https://query1.finance.yahoo.com/v8/finance/chart/<KODE>.JK?interval=1d&range=1d`, header `User-Agent: Mozilla/5.0`, `next: { revalidate: 60 }`, `signal: AbortSignal.timeout(5000)`; harga `Math.round`.
- [ ] **Step 5: Implementasi `app/api/harga/route.ts`.** Cek sesi lewat `createClient()` + `supabase.auth.getUser()` (gaya `lib/supabase/server.ts`); bila tak ada → 401. Parse `s`, `fetchQuotes`, lalu untuk tiap kode berhasil `update holdings set last_price, last_price_at where symbol = kode and last_price is distinct from harga` (lewat klien user, RLS membatasi ke miliknya; abaikan error update). Kembalikan `{quotes, open: isMarketOpen()}`.
- [ ] **Step 6: Jalankan** `npx vitest run lib/stock-price.test.ts` → PASS. Dengan `npm run dev` berjalan dan sesi masuk, `fetch("/api/harga?s=BBCA")` di konsol browser → `quotes.BBCA.price` terisi; tanpa login → 401.
- [ ] **Step 7: Commit** (setelah user setuju) ketiga file.

---

### Task 5: Aksi server, query, dan penyimpanan dompet aktif

**Files:**
- Create: `lib/actions/holdings.ts`
- Modify: `lib/validation.ts`, `lib/validation.test.ts`, `lib/actions/wallets.ts`, `lib/queries.ts`, `lib/i18n-en.ts`

**Interfaces:**
- Consumes: `Holding`, `SYMBOL_RE`, `positionValue`, `tradeAmount`; RPC Task 2; `walletError`, `getActiveWalletIds`, `toOccurredAt`, `requireUser`.
- Produces (`validation.ts`): `buySchema` (`wallet_id` uuid, `symbol` — `trim().toUpperCase()` lalu `SYMBOL_RE`, pesan `"Kode saham tidak valid"`, `lots` bilangan bulat ≥ 1 dari string digit, pesan `"Jumlah lot tidak valid"`, `price` `rupiah(1)`, `occurred_at` date, `use_buying_power` literal `"1"` opsional); `sellSchema` (`holding_id`, `lots`, `price`, `occurred_at`); `holdingEditSchema` (`id`, `lots`, `avg_price` `rupiah(1)`).
- Produces (`lib/actions/holdings.ts`, `"use server"`): `buyHolding(_: ActionState, fd: FormData): Promise<ActionState>`; `sellHolding(_: ActionState, fd: FormData): Promise<ActionState>`; `updateHolding(_: ActionState, fd: FormData): Promise<ActionState>` (koreksi `shares`/`avg_price`, tanpa transfer); `deleteHolding(id: string): Promise<ActionState>` (tanpa transfer). Semua memanggil `revalidatePath("/", "layout")`; error RPC dipetakan ke `"Jumlah jual melebihi kepemilikan"`, `"Dompet buying power sudah diarsipkan"`, `"Dompet saham tidak valid"`, `"Posisi tidak ditemukan"`, lainnya `"Gagal menyimpan, coba lagi"`.
- Produces (`queries.ts`): `getHoldings(sb: Supabase): Promise<Holding[]>` (`cache`, bigint → `Number`); `getWallets` kini memilih `funding_wallet_id`, dan untuk dompet `stock` mengisi `balance = Σ positionValue` serta `invested = Σ shares·avg_price`; dompet lain `invested: null`.
- `saveWallet`: untuk `stock` → `funding_wallet_id` harus dompet aktif milik user, bukan `stock`/loan (query `type`), `initial_balance` 0; tipe lain → `funding_wallet_id: null`; mengubah dompet `stock` yang masih punya posisi ke tipe lain → error `"Hapus saham di dompet ini dulu"`.

- [ ] **Step 1: Tulis tes gagal** di `validation.test.ts`: `buySchema` menerima `{symbol:" bbca ", lots:"5", price:"9.000", …}` dengan hasil `symbol "BBCA"`, `lots 5`, `price 9000`; menolak `lots "0"`, `"1.5"`, `"-2"`, `price "0"`, `symbol "BB"`; `sellSchema` dan `holdingEditSchema` menolak lots 0.
- [ ] **Step 2: Jalankan** `npx vitest run lib/validation.test.ts` → FAIL.
- [ ] **Step 3: Implementasi** skema, `holdings.ts` (RPC `holding_buy`/`holding_sell` dengan argumen `p_lots` dst.; `occurred_at` lewat `toOccurredAt`; `buyHolding` memeriksa `walletError([wallet_id], …)`), `getHoldings`, perubahan `getWallets`/`saveWallet`.
- [ ] **Step 4: i18n.** Tambah semua literal pesan error baru di atas ke `lib/i18n-en.ts` bila dilewatkan `t()` di UI (pesan dari action ditampilkan lewat `FormError`; cek apakah `FormError` menerjemahkan dan ikuti polanya untuk pesan yang sudah ada, mis. `"Gagal menyimpan, coba lagi"`).
- [ ] **Step 5: Jalankan** `npx vitest run` → PASS; `npx tsc --noEmit` bersih.
- [ ] **Step 6: Commit** (setelah user setuju).

---

### Task 6: Form dompet dan kartu dompet aktif

**Files:**
- Modify: `components/wallets/WalletForm.tsx`, `components/wallets/WalletFace.tsx`, semua pemanggil `WalletForm`/`WalletDialog` (`grep -rn "WalletForm\|WalletDialog" components app`), `lib/i18n-en.ts`

**Interfaces:**
- Consumes: `Wallet.funding_wallet_id/invested`, `plLabel`, `isLoan`.
- Produces: `WalletForm` prop baru `wallets: Wallet[]` (pilihan dompet buying power = aktif, bukan loan, bukan `stock`, bukan dompet yang sedang diedit); `WalletFace` `Face` + `invested?: number | null`.

- [ ] **Step 1: `WalletForm`.** Bila `type === "stock"`: sembunyikan field Saldo, tampilkan `Field` "Buying power dari" berisi `Picker name="funding_wallet_id"` (opsi dari `wallets`, nilai awal `wallet?.funding_wallet_id`); pratinjau `WalletFace` memakai `type` yang dipilih. Teruskan prop `wallets` dari tiap pemanggil.
- [ ] **Step 2: `WalletFace`.** Untuk `type === "stock"`: pil kanan atas = nilai portofolio (`balance`) seperti dompet biasa; baris kiri bawah = `Modal {Money invested}` bila `invested` ada, dan di kanannya `plLabel(balance − invested, pct)` memakai token positif/negatif dari `docs/knowledge/design-system.md` (di atas wallpaper kartu yang gelap, bungkus dengan pil tint seperti pil saldo agar kontras terbaca). Tanpa `invested` (belum ada posisi) tampil label tipe seperti biasa.
- [ ] **Step 3: i18n** untuk `"Buying power dari"`, `"Modal"` (cek dulu apakah sudah ada).
- [ ] **Step 4: Verifikasi.** `npx vitest run` PASS, `npx tsc --noEmit` bersih; di browser (`npm run dev`, akun uji dari `.env.local`): Dompet → Tambah Dompet → Jenis "Investasi Aktif" memunculkan picker buying power dan menyembunyikan Saldo; simpan dompet pasangan → kartu muncul di tab Other dengan nilai Rp 0; memilih tanpa buying power menampilkan "Pilih dompet buying power".
- [ ] **Step 5: Commit** (setelah user setuju).

---

### Task 7: Panel portofolio, form saham, dan harga langsung

**Files:**
- Create: `components/wallets/Portfolio.tsx`, `components/wallets/HoldingForm.tsx`, `components/wallets/useQuotes.ts`
- Modify: `components/wallets/DompetView.tsx`, `app/(app)/dompet/page.tsx`, `lib/i18n-en.ts`

**Interfaces:**
- Consumes: `getHoldings`, `buyHolding/sellHolding/updateHolding/deleteHolding`, `portfolioSummary`, `plLabel`, `isMarketOpen`, route `/api/harga`.
- Produces: `useQuotes(symbols: string[]): { quotes: Record<string, number>; at: Date | null; status: "idle" | "loading" | "ok" | "stale"; refresh: () => void }` — fetch sekali saat mount/ganti kode; ulang tiap 60 dtk hanya bila `document.visibilityState === "visible"` dan `isMarketOpen()`; gagal → `stale` dengan nilai terakhir dipertahankan. `Portfolio` props `{ wallet: Wallet; holdings: Holding[]; quotes: Record<string, number>; at: Date | null; status; onRefresh: () => void }`. `HoldingForm` props `{ mode: "add" | "buy" | "sell" | "edit"; wallet: Wallet; holding?: Holding; onDone: () => void }`. `DompetView` prop baru `holdings: Holding[]`.

- [ ] **Step 1: `page.tsx`** memuat `getHoldings(supabase)` dan meneruskannya.
- [ ] **Step 2: `useQuotes.ts`** sesuai Interfaces (hanya klien, `"use client"`).
- [ ] **Step 3: `HoldingForm.tsx`** dalam `Dialog` dengan `useFormDone`: mode `add` → Kode (otomatis huruf besar, `maxLength 5`), Jumlah lot, Harga beli per lembar (`AmountInput`), tanggal (`DateField`, default hari ini WIB), kotak "Sudah kupegang sebelumnya" (nilai `use_buying_power` dikirim `"1"` saat **tidak** dicentang); `buy` → sama tanpa Kode; `sell` → Jumlah lot (tampilkan kepemilikan maksimal) + Harga jual; `edit` → Jumlah lot + Harga rata-rata. Di bawah form `buy`/`sell` tampilkan total `tradeAmount` dan, untuk `buy`/`add` tanpa centang, "dipotong dari {nama buying power}".
- [ ] **Step 4: `Portfolio.tsx`.** Judul "Portofolio" + tombol Tambah saham; per posisi baris (pola `useOpenRow` dari `TxCard`): kode, `N lot`, `rata-rata → sekarang`, nilai, `plLabel`; dibuka menampilkan Beli lagi · Jual · Ubah · Hapus (Hapus lewat `useConfirm`, teks bahwa buying power tidak berubah). Baris status: "Diperbarui {jam WIB} · tertunda ±15 mnt" + tombol segarkan; "Pasar tutup · harga penutupan terakhir" bila `!isMarketOpen()`; "Harga tidak terbarui" bila `stale`. Keadaan kosong memakai `EmptyState`. Animasi `motion/react`.
- [ ] **Step 5: `DompetView.tsx`.** Untuk `current.type === "stock"`: ambil `holdings` milik dompet, panggil `useQuotes`, hitung `portfolioSummary(holdings, quotes)`, kirim `balance: value` dan `invested: cost` ke `WalletFace` dompet terbuka, dan render `Portfolio` di antara kartu dan daftar transaksi. Hook dipanggil tanpa syarat (kode kosong bila bukan `stock`) agar urutan hook tetap.
- [ ] **Step 6: i18n** semua literal baru ("Portofolio", "Tambah saham", "Beli lagi", "Jual", "Kode saham", "Jumlah lot", "Harga beli per lembar", "Harga jual per lembar", "Sudah kupegang sebelumnya", "Pasar tutup · harga penutupan terakhir", "Harga tidak terbarui", dst.).
- [ ] **Step 7: Verifikasi di browser** (akun uji, dompet pasif "RDN" berisi saldo, dompet aktif dari Task 6):
  - Tambah BBCA 10 lot @ harga beli: RDN berkurang `10·100·harga`; satu transfer "Beli BBCA 10 lot @…" muncul di kedua dompet; kartu menampilkan nilai, modal, untung/rugi.
  - Beli lagi 5 lot @ harga lain → rata-rata tertimbang sesuai hitungan tangan.
  - Tambah TLKM dengan "Sudah kupegang sebelumnya" dicentang → RDN tidak berubah.
  - Jual 3 lot → RDN naik, lot berkurang, rata-rata tetap; jual melebihi kepemilikan → pesan "Jumlah jual melebihi kepemilikan"; jual semua → baris hilang.
  - Arsipkan RDN lalu coba beli → "Dompet buying power sudah diarsipkan"; pulihkan lagi.
  - Ubah dan Hapus posisi tidak mengubah saldo RDN. Saldo total di layar utama memuat nilai portofolio.
  - Harga tampil dari Yahoo (cocok dengan Ajaib ±jeda); di luar jam bursa tampil "Pasar tutup"; blokir `/api/harga` di DevTools → "Harga tidak terbarui" dengan nilai terakhir. Tidak ada galat di konsol.
- [ ] **Step 8: Commit** (setelah user setuju).

---

### Task 8: Dokumentasi dan pemeriksaan akhir

**Files:**
- Create: `docs/knowledge/memory/dompet-investasi.md`
- Modify: `docs/knowledge/README.md`, `docs/knowledge/database.md`, `docs/knowledge/screens.md`

- [ ] **Step 1:** Catatan memory `dompet-investasi.md` (frontmatter `title/tags/type/updated`; fakta + **Why** + **How to apply**; `[[wikilink]]` ke `[[dompet-saving-loan-other]]`, `[[transfer-not-income-expense]]`, `[[wallet-archive-not-delete]]`, `[[balance-from-view]]`) berisi: pasangan pasif–aktif, beli/jual lewat transfer, nilai dari `holdings` bukan view, sumber harga Yahoo (tidak resmi, ±10–15 mnt) dan cara menggantinya (`lib/stock-price.ts`), dan batasan (hanya BEI; Ubah/Hapus posisi tidak membuat transfer). Tautkan di `README.md`; perbarui `database.md` (tipe `stock`, `funding_wallet_id`, `holdings`, RPC) dan `screens.md` (Dompet → Other).
- [ ] **Step 2:** `npx vitest run` → semua PASS; `npm run build` → sukses.
- [ ] **Step 3: Commit** (setelah user setuju); deploy hanya bila user meminta.
