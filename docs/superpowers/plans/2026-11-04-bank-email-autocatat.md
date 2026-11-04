# Auto-catat transaksi dari email bank Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Email transaksi dari bank/e-wallet yang diteruskan Shortcuts iPhone tercatat otomatis di TaMoney, atau masuk "Perlu ditinjau" bila belum pasti.

**Architecture:** Endpoint baru `/api/pintasan/email` mem-parse email lewat parser per bank (`lib/bank-email/`), lalu memanggil satu RPC `SECURITY DEFINER` bertoken (`pintasan_email_ingest`) yang dedup, auto-simpan (merchant dikenal), atau menaruh di `bank_inbox`. UI inbox memakai RPC `bank_inbox_save` (security invoker) yang sekaligus mengajari `merchant_rules`.

**Tech Stack:** Next.js (app router), Supabase Postgres + RLS, Vitest, `motion/react`, zod.

**Spec:** `docs/superpowers/specs/2026-11-04-bank-email-autocatat-design.md`

## Global Constraints

- UI Bahasa Indonesia; teks baru dibungkus `t()` dan ditambahkan ke `lib/i18n-en.ts`.
- Uang = rupiah utuh (`bigint`), diparse lewat `lib/money.ts`; nominal `> 0` dan `<= 1000000000000`.
- Zona waktu `Asia/Jakarta` (offset `+07:00`).
- Transfer bukan pemasukan/pengeluaran; transfer tidak diberi kategori.
- Wallet hanya diarsipkan, tidak dihapus; dompet terarsip tidak dipakai (`archived_at is null`).
- Body email maks 20 KB. Isi mentah dikosongkan 90 hari setelah `reviewed_at`.
- Auth = Bearer `tm_…` yang sama dengan `/api/pintasan`; RPC ingest grant hanya ke `anon`, `search_path = ''`.
- Animasi pakai `motion/react`, bukan CSS transition; token/komponen dari `docs/knowledge/design-system.md`.
- Perintah: `npm test` · `npm run build`. Jangan apply migrasi ke Supabase atau deploy/push tanpa diminta pengguna.

## Review Focus

1. Email yang sama terkirim dua kali → tepat satu baris (Task 2, Task 3).
2. Nominal berformat `Rp 1.250.000,00` / `IDR 25.000` → parse benar; `parseRupiah` menolak koma, jadi perlu helper sendiri (Task 1).
3. Teks yang memuat kata debit dan kredit sekaligus, atau tanpa kata kunci → `null`, bukan tebakan (Task 1).
4. Body > 20 KB atau bukan JSON → ditolak tanpa 500 (Task 3).
5. Token dicabut, atau merchant yang sama milik pengguna lain → tidak bocor (Task 2).

---

### Task 1: Inti parser (`lib/bank-email/`)

**Files:**
- Create: `lib/bank-email/types.ts`, `lib/bank-email/amount.ts`, `lib/bank-email/merchant.ts`, `lib/bank-email/index.ts`
- Test: `lib/bank-email/bank-email.test.ts`

**Interfaces:**
- Produces:
  - `type EmailInput = { sender: string; subject: string; body: string }`
  - `type ParsedTx = { kind: "income" | "expense"; amount: number; merchant: string; occurredAt: string | null; walletHint: string | null; maybeTransfer: boolean }` (`occurredAt` = ISO dengan `+07:00`, `null` bila email tak memuat waktu)
  - `type BankParser = { domains: string[]; parse(e: EmailInput): ParsedTx | null }`
  - `amountFromText(s: string): number | null` — ambil nominal pertama berformat `Rp`/`IDR`, titik ribuan, koma desimal dibuang bila `,00`.
  - `normalizeMerchant(s: string): string`
  - `jakartaIso(day: number, monthName: string, year: number, hh: number, mm: number): string`
  - `parseEmail(e: EmailInput): ParsedTx | null` — pilih parser dari domain pengirim di registry `PARSERS: BankParser[]` (awalnya kosong; Task 6 mengisinya).

- [ ] **Step 1: Write the failing tests** di `bank-email.test.ts`:
  - `amountFromText("Rp 1.250.000,00")` → `1250000`; `"IDR 25.000"` → `25000`; `"Rp25.000"` → `25000`; `"tanpa angka"` → `null`; `"Rp 0"` → `null`; `"Rp 1.234,56"` → `null` (sen non-nol tidak diterima).
  - `normalizeMerchant("  QRIS  Kopi   Kenangan ")` → `"kopi kenangan"`; `"TRF Budi"` → `"budi"`.
  - `jakartaIso(4, "Nov", 2026, 13, 5)` → `"2026-11-04T13:05:00+07:00"`; bulan Indonesia dan Inggris (`"Agu"`, `"Aug"`) sama-sama dikenali.
  - `parseEmail({ sender: "x@tak-dikenal.com", subject: "", body: "Rp 10.000" })` → `null`.
- [ ] **Step 2: Run** `npx vitest run lib/bank-email` — Expected: FAIL (modul belum ada).
- [ ] **Step 3: Implement** keempat file sesuai Interfaces. `amountFromText` memakai satu regex, bukan `parseRupiah` (yang menolak koma). `parseEmail` mengambil domain dari `sender` (bagian setelah `@`, huruf kecil) dan mencocokkan akhiran dengan `parser.domains`.
- [ ] **Step 4: Run** `npx vitest run lib/bank-email` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: bank email parser core`.

---

### Task 2: Migrasi dan RPC

**Files:**
- Create: `supabase/migrations/20261104000000_bank_inbox.sql`

**Interfaces:**
- Produces tabel:
  - `public.bank_inbox` — kolom sesuai spec: `id`, `user_id`, `email_hash text`, `sender text`, `raw_text text not null default ''`, `kind tx_kind null`, `amount bigint null`, `merchant text null`, `occurred_at timestamptz null`, `wallet_id uuid null`, `maybe_transfer boolean not null default false`, `parsed boolean not null`, `status text check in ('pending','saved','dismissed') default 'pending'`, `reviewed_at`, `created_at`. `unique (user_id, email_hash)`. FK `(wallet_id, user_id) → wallets (id, user_id)`.
  - `public.merchant_rules` — `user_id`, `merchant`, `category_id`, `wallet_id`, `unique (user_id, merchant)`, FK komposit owner-scoped ke `categories`/`wallets` (pola `20261029010000_owner_scoped_fks.sql`), index untuk tiap FK.
  - Keduanya: RLS "own rows" untuk `authenticated` (pola `api_tokens`), `revoke all … from anon`.
- Produces fungsi:
  - `pintasan_email_ingest(p_token text, p_hash text, p_sender text, p_raw text, p_kind tx_kind, p_amount bigint, p_merchant text, p_occurred_at timestamptz, p_wallets text[], p_maybe_transfer boolean) returns jsonb` → `{error:'token'}` | `{status:'duplicate'}` | `{status:'saved', kind, amount, category, wallet}` | `{status:'inbox'}`. `p_kind is null` berarti parse gagal (baris `parsed=false`).
  - `bank_inbox_save(p_id uuid, p_kind tx_kind, p_wallet uuid, p_to_wallet uuid, p_category uuid) returns void` — `security invoker`. Transfer bila `p_to_wallet` terisi (tanpa kategori, tanpa rule).

- [ ] **Step 1: Write migration.** Aturan `pintasan_email_ingest`: validasi token + `update api_tokens set last_used_at` (salin pola `pintasan_add`); bila `p_hash` sudah ada untuk user → `duplicate`; auto-simpan hanya bila `p_kind is not null`, `not p_maybe_transfer`, ada dompet aktif cocok `p_wallets`, dan ada `merchant_rules` untuk `p_merchant` → insert `transactions` (kategori dari rule, `occurred_at = coalesce(p_occurred_at, now())`, `note = p_merchant`); selain itu insert `bank_inbox` dengan `wallet_id` tebakan (nullable). Di awal, bersihkan malas: `update bank_inbox set raw_text = '' where user_id = v_user and reviewed_at < now() - interval '90 days' and raw_text <> ''`. `bank_inbox_save`: insert transaksi, `insert … on conflict (user_id, merchant) do update` ke `merchant_rules` (kecuali transfer atau merchant kosong), set `status='saved', reviewed_at=now()`. Grant `ingest` hanya ke `anon` (komentar advisor 0028 seperti `pintasan_add`); `bank_inbox_save` hanya ke `authenticated`.
- [ ] **Step 2: Verify di transaksi yang di-rollback** lewat Supabase `execute_sql` (`begin; … rollback;`), memakai pengguna uji dan token uji yang dibuat di dalam transaksi. **Minta persetujuan pengguna sebelum menyentuh proyek Supabase.** Skenario dan hasil yang diharapkan:
  1. Hash baru, merchant tanpa rule → `{"status":"inbox"}`, 1 baris `pending`.
  2. Hash sama dipanggil lagi → `{"status":"duplicate"}`, tetap 1 baris.
  3. Setelah `bank_inbox_save` untuk baris (1) → ada `merchant_rules`; email baru merchant sama → `{"status":"saved"}` dan 1 baris `transactions`.
  4. `p_maybe_transfer = true` walau rule ada → `inbox`.
  5. Dompet cocok terarsip → `inbox`.
  6. Token dicabut → `{"error":"token"}`; rule milik pengguna B tidak dipakai untuk pengguna A.
  7. `p_kind null` → baris `parsed=false` dengan `raw_text` utuh.
  8. Baris `reviewed_at` 91 hari lalu → `raw_text` jadi `''` setelah ingest berikutnya.
- [ ] **Step 3: Run** `get_advisors` (security) — Expected: hanya 0028 untuk `pintasan_email_ingest`, sudah dikomentari.
- [ ] **Step 4: Commit** `feat: bank_inbox, merchant_rules, ingest RPC`.

---

### Task 3: Endpoint `/api/pintasan/email`

**Files:**
- Create: `app/api/pintasan/email/route.ts`, `lib/bank-email/ingest.ts`
- Test: `lib/bank-email/ingest.test.ts`

**Interfaces:**
- Consumes: `parseEmail`, `ParsedTx`, `EmailInput` (Task 1); RPC `pintasan_email_ingest` (Task 2); `hashToken`-gaya sha256 (`node:crypto`).
- Produces:
  - `parseEmailBody(body: unknown): { success: true; data: EmailInput } | { success: false; error: string }` — zod: `pengirim`, `subjek` (default `""`), `isi` wajib; `isi` di-trim.
  - `emailHash(e: EmailInput): string` — sha256 hex dari `sender\nsubject\nbody` yang dinormalisasi (huruf kecil, spasi runtuh).
  - `ingestReply(r: IngestResult, tx: ParsedTx | null): { status: number; text: string }` — 201 `✓ Pengeluaran Rp 25.000 · {kategori} · {dompet}`, 202 `Masuk kotak masuk: perlu ditinjau`, 200 `Sudah dicatat`, 401 untuk `error:'token'`.

- [ ] **Step 1: Write failing tests** di `ingest.test.ts`: `parseEmailBody({pengirim:"a@bca.co.id",isi:" hai "})` → `data.body === "hai"`; tanpa `isi` → `success:false`; `emailHash` sama untuk teks yang hanya beda spasi/huruf besar, beda untuk nominal berbeda; `ingestReply({status:'saved',kind:'expense',amount:25000,category:'Makan & Minum',wallet:'BCA'}, …)` → `{status:201,text:"✓ Pengeluaran Rp 25.000 · Makan & Minum · BCA"}`; `duplicate` → 200; `inbox` → 202; token → 401.
- [ ] **Step 2: Run** `npx vitest run lib/bank-email/ingest.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `ingest.ts`, lalu `route.ts` mengikuti `app/api/pintasan/route.ts`: token Bearer (401 bila tak ada), tolak `content-length`/body > 20 KB dengan 413, JSON gagal atau skema gagal → 422, `parseEmail` (null → kirim `p_kind=null`), panggil RPC dengan `p_wallets = [walletHint?.toLowerCase()]`, error RPC → 500, balas lewat `ingestReply`. Balasan `text/plain`, `cache-control: no-store`.
- [ ] **Step 4: Run** `npx vitest run lib/bank-email` dan `npm run build` — Expected: PASS, build sukses.
- [ ] **Step 5: Commit** `feat: /api/pintasan/email endpoint`.

---

### Task 4: Server actions inbox

**Files:**
- Create: `lib/actions/inbox.ts`
- Test: tidak ada unit (tipis, memanggil RPC); diverifikasi di Task 5.

**Interfaces:**
- Consumes: RPC `bank_inbox_save` (Task 2); pola `lib/actions/transactions.ts`, `requireUser` dari `lib/supabase/server`.
- Produces:
  - `saveInboxItem(input: { id: string; kind: "income" | "expense"; walletId: string; categoryId: string }): Promise<{ ok: true } | { ok: false; error: string }>`
  - `saveInboxTransfer(input: { id: string; walletId: string; toWalletId: string }): Promise<…>` (sama bentuknya)
  - `dismissInboxItem(id: string): Promise<…>` — set `status='dismissed', reviewed_at=now()`.
  - Ketiganya memanggil `revalidatePath` untuk halaman inbox dan Dashboard.

- [ ] **Step 1: Implement** ketiganya mengikuti pola file `transactions.ts` (validasi zod UUID, pesan error Indonesia).
- [ ] **Step 2: Run** `npm run build` — Expected: sukses.
- [ ] **Step 3: Commit** `feat: inbox server actions`.

---

### Task 5: UI "Perlu ditinjau" dan panduan setup

**Files:**
- Create: `app/(app)/pintasan/inbox/page.tsx`, `components/pintasan/InboxList.tsx`
- Modify: `app/(app)/pintasan/page.tsx` (tautan ke inbox + panduan Shortcuts Automation), `app/(app)/pengaturan/page.tsx` (baris tautan dengan badge jumlah pending, di dekat baris Pintasan yang ada), `lib/i18n-en.ts` (semua string baru)

**Interfaces:**
- Consumes: `saveInboxItem`, `saveInboxTransfer`, `dismissInboxItem` (Task 4); tabel `bank_inbox` via `supabase.from("bank_inbox")`; komponen `Card`, `EmptyState` dari `components/ui/EmptyState`.
- Produces: `InboxList({ items, wallets, categories })` — client component; tiap item menampilkan nominal (`formatRupiah`), merchant, tanggal (`Asia/Jakarta`), pilih dompet/kategori terisi tebakan, tombol **Simpan**, **Abaikan**, dan **Jadikan transfer** (hanya bila `maybe_transfer`, meminta dompet tujuan). Item `parsed=false` menampilkan `raw_text` dan meminta kind + nominal manual dengan menyimpannya lewat alur transaksi biasa lalu **Abaikan**.

- [ ] **Step 1: Implement** halaman inbox (server component: ambil `status='pending'`, urut `created_at desc`) dan `InboxList` dengan `motion/react` untuk masuk/keluarnya item (skill `apple-design`, token dari `design-system.md`). Keadaan kosong: `EmptyState` "Tidak ada yang perlu ditinjau".
- [ ] **Step 2: Implement** panduan setup di halaman Pintasan: endpoint `…/api/pintasan/email`, JSON body `{"pengirim","subjek","isi"}`, langkah Shortcuts → Automation → Email → dari pengirim X → Get contents of URL (POST, header `Authorization: Bearer <token>`), plus daftar domain pengirim yang didukung (diambil dari `PARSERS`).
- [ ] **Step 3: Verify** dengan `preview_start` dev server: kirim `curl` POST ke `/api/pintasan/email` memakai token uji dan email contoh → item muncul di `/pintasan/inbox`; Simpan → transaksi muncul di Rekap dan item hilang; kirim email merchant sama → balasan 201 tanpa lewat inbox. Cek konsol tanpa error.
- [ ] **Step 4: Run** `npm test` dan `npm run build` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: Perlu ditinjau inbox and email setup guide`.

---

### Task 6: Parser per bank (butuh email asli)

**Files:**
- Create: `lib/bank-email/bca.ts`, `mandiri.ts`, `bri.ts`, `bni.ts`, `ewallet.ts` (satu file per bank/e-wallet yang contohnya tersedia); fixture di `lib/bank-email/fixtures/<bank>-<kasus>.txt`
- Modify: `lib/bank-email/index.ts` (daftarkan ke `PARSERS`)
- Test: `lib/bank-email/<bank>.test.ts`

**Interfaces:**
- Consumes: `BankParser`, `ParsedTx`, `amountFromText`, `normalizeMerchant`, `jakartaIso` (Task 1).
- Produces: satu `BankParser` per bank; `domains` dari pengirim asli di contoh; `walletHint` = nama bank.

**Prasyarat:** contoh email asli (disensor) dari pengguna untuk tiap bank. Kerjakan satu bank per iterasi; bank tanpa contoh dilewati dan tidak ditebak.

Per bank:
- [ ] **Step 1: Simpan** contoh email sebagai fixture; tulis tes dengan nilai tepat dari fixture (nominal, `kind`, `merchant` ternormalisasi, `occurredAt`), plus satu tes email bernada ambigu/tak dikenal → `null`, dan satu tes transfer antar-rekening → `maybeTransfer: true` bila format bank membedakannya.
- [ ] **Step 2: Run** `npx vitest run lib/bank-email/<bank>.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** parser: cocokkan kata kunci debit/kredit eksplisit; bila keduanya atau tidak ada → `null`. Ekstrak merchant dan waktu dengan helper Task 1.
- [ ] **Step 4: Run** `npx vitest run lib/bank-email` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: parser email <bank>`.

---

### Task 7: Dokumentasi vault

**Files:**
- Modify: `docs/knowledge/database.md` (tabel/RPC baru), `docs/knowledge/README.md` (tautan)
- Create: `docs/knowledge/memory/bank-email-autocatat.md` (frontmatter `title/tags/type/updated`, fakta + **Why** + **How to apply**, `[[wikilink]]` ke catatan Pintasan yang ada)

- [ ] **Step 1: Tulis** ketiganya sesuai konvensi `CLAUDE.md` (alasan: iOS tak bisa baca notifikasi app, jadi email + Shortcuts; aturan auto-simpan vs inbox).
- [ ] **Step 2: Commit** `docs: bank email auto-catat notes`.
