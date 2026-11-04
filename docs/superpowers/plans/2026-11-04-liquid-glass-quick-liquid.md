# Liquid glass dengan quick-liquid (Tahap 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permukaan kaca statis (bar bawah HP, pil dan kluster header, segmen, kartu halaman masuk) mendapat refraksi latar quick-liquid di Chromium, tanpa mengubah tampilan di Safari dan browser lain.

**Architecture:** Komponen `GlassLens` menaruh lapisan lensa `absolute` di dalam host kaca yang ada dan memasang `LiquidGlassEngine` hanya pada `div` di dalam lapisan itu, jadi host (posisi, transform, animasi `motion`) tidak tersentuh. Logika murni (deteksi dukungan, peta jenis permukaan → konfigurasi) dipisah ke modul yang dites. Hanya Tahap 1; Tahap 2 (dialog, popover, kantong dompet, sidebar) ditulis setelah pengguna memeriksa Tahap 1 di Chrome.

**Tech Stack:** React/Next.js, `quick-liquid` 0.1.2 (sudah terpasang), `motion/react`, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-04-liquid-glass-quick-liquid-design.md`

## Global Constraints

- Safari (termasuk iPhone, PWA, dan Chrome iOS yang memakai WebKit) tetap memakai `.glass` seperti sekarang; mesin tidak dijalankan di sana.
- Host kaca tidak boleh diberi `filter`, `opacity`, `mask`, atau `isolation`; saat lensa aktif host kehilangan `backdrop-filter`-nya sendiri (kelas `glass-live`).
- Animasi tetap `motion/react`; tidak ada perubahan tata letak atau token warna.
- Vitest tidak punya alias `@/`: logika yang dites hanya mengimpor relatif dan tidak mengimpor komponen.
- Deteksi dukungan: spec menyebut pengecekan fitur; rencana ini menambah syarat mesin Chromium karena Safari dapat mem-parse `backdrop-filter: url()` tanpa merendernya, sehingga `CSS.supports` saja tidak cukup. Ini dicatat sebagai keputusan.
- Jangan push atau deploy; commit per task. `package.json` dan `package-lock.json` sudah berubah karena pemasangan paket oleh pengguna dan ikut di commit Task 2.
- Working tree punya edit pengguna lain yang belum di-commit; baca keadaan file sebelum mengubahnya.

## Review Focus

1. Safari, Chrome iOS (CriOS, WebKit), dan Firefox: lensa tidak pernah terpasang (Task 1).
2. `prefers-reduced-transparency`: lensa tidak terpasang (Task 1).
3. SSR dan hidrasi: server tidak merender lensa, jadi tidak ada ketidakcocokan hidrasi (Task 3, dicek di konsol browser).
4. Pembersihan: saat unmount mesin dihancurkan dan `glass-live` dilepas, sehingga host tidak berakhir tanpa kaca sama sekali (Task 2, Task 3).
5. Ganti tema terang/gelap: konfigurasi lensa mengikuti `data-theme` dan media query (Task 2).

---

### Task 1: Deteksi dukungan dan konfigurasi permukaan

**Files:**
- Create: `lib/glass-support.ts`, `lib/glass-config.ts`
- Test: `lib/glass-support.test.ts`, `lib/glass-config.test.ts`

**Interfaces:**
- Produces:
  - `type GlassEnv = { cssSupports: (property: string, value: string) => boolean; chromium: boolean; reducedTransparency: boolean }`
  - `supportsRefraction(env: GlassEnv): boolean` — true hanya bila `chromium` benar, `cssSupports("backdrop-filter", "url(#a)")` benar, dan `reducedTransparency` salah.
  - `type GlassSurface = "bar" | "pill" | "segment" | "panel" | "sidebar" | "card"`; `type GlassAppearance = "light" | "dark"`
  - `glassConfig(surface: GlassSurface, appearance: GlassAppearance): { material: "thin" | "regular" | "thick"; quality: "low" | "medium" | "high"; appearance: GlassAppearance; refractionMode: "svg" }`

- [ ] **Step 1: Write the failing tests**
  - `glass-support.test.ts`: `supportsRefraction({ cssSupports: () => true, chromium: true, reducedTransparency: false })` → `true`; `chromium: false` (Safari, CriOS, Firefox) → `false` walau `cssSupports` true; `reducedTransparency: true` → `false`; `cssSupports: () => false` → `false`; `cssSupports` dipanggil dengan `("backdrop-filter", "url(#a)")`.
  - `glass-config.test.ts`: `glassConfig("bar", "dark")` → material `"thin"`, `appearance: "dark"`, `refractionMode: "svg"`; `pill` dan `segment` → `"thin"`; `card` → `"regular"`; `panel` dan `sidebar` → `"thick"`; `sidebar` dan `panel` → quality `"low"`; `bar`, `pill`, `segment`, `card` → quality `"medium"`; `appearance` diteruskan apa adanya.
- [ ] **Step 2: Run** `npx vitest run lib/glass-support.test.ts lib/glass-config.test.ts` — Expected: FAIL (modul belum ada).
- [ ] **Step 3: Implement** kedua modul sesuai Interfaces (fungsi murni, tanpa impor `quick-liquid` dan tanpa akses DOM).
- [ ] **Step 4: Run** perintah Step 2 — Expected: PASS.
- [ ] **Step 5: Commit** `feat: glass support detection and per-surface config`.

---

### Task 2: `GlassLens`, hook, dan CSS `glass-live`

**Files:**
- Create: `components/ui/GlassLens.tsx`, `components/ui/useGlass.ts`
- Modify: `app/globals.css`, `package.json`, `package-lock.json` (ikut commit)

**Interfaces:**
- Consumes: `supportsRefraction`, `GlassEnv`, `glassConfig`, `GlassSurface`, `GlassAppearance` (Task 1).
- Produces:
  - `useGlassSupport(): boolean` — `useSyncExternalStore`; snapshot server `false`; di klien membangun `GlassEnv` dari `CSS.supports`, `navigator.userAgentData?.brands` (mengandung "Chromium"), dan `matchMedia("(prefers-reduced-transparency: reduce)")`.
  - `useGlassAppearance(): GlassAppearance` — dari `document.documentElement.dataset.theme` (`light`/`dark`) atau `prefers-color-scheme` bila kosong; berlangganan ke perubahan atribut `data-theme` (MutationObserver) dan media query.
  - `GlassLens({ surface, radius }: { surface: GlassSurface; radius: number })` — tidak merender apa pun bila `useGlassSupport()` false.
  - CSS: `.glass-live { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }` dan `.glass.glass-live { background: transparent; }`.

- [ ] **Step 1: Implement `useGlass.ts`** dengan dua hook di atas (snapshot server aman untuk SSR; tidak ada akses `window` saat render di server).
- [ ] **Step 2: Implement `GlassLens`** — saat aktif, render `<span aria-hidden className="pointer-events-none absolute inset-0 -z-10"><div ref className="size-full" /></span>`; efek mengimpor `quick-liquid` secara dinamis (`import("quick-liquid")`), membuat `new LiquidGlassEngine(div, { ...glassConfig(surface, appearance), borderRadius: radius })`, menambah kelas `glass-live` ke `span.parentElement`; cleanup menghancurkan mesin (`engine.destroy()`) dan melepas `glass-live`, juga bila komponen di-unmount sebelum impor selesai. Efek terpisah memanggil `engine.setConfig` saat `appearance` berubah.
- [ ] **Step 3: Tambah CSS** `glass-live` di `app/globals.css` tepat setelah blok `.glass`.
- [ ] **Step 4: Verify** — `npx tsc --noEmit` tanpa galat baru dan `npm run build` sukses. Expected: build lolos.
- [ ] **Step 5: Commit** (termasuk `package.json` dan `package-lock.json`) `feat: GlassLens (quick-liquid) behind existing glass hosts`.

---

### Task 3: Pasang di permukaan Tahap 1 dan verifikasi

**Files:**
- Modify: `app/(app)/layout.tsx` (pil merek dan kluster tombol header), `components/shell/Nav.tsx` (TabBar), `components/ui/Segmented.tsx` (`glass`), `components/auth/AuthVisual.tsx` (kartu `glass`)

**Interfaces:**
- Consumes: `GlassLens` (Task 2).

- [ ] **Step 1: Pasang lensa** sebagai anak pertama masing-masing host:
  - header: pil merek `<GlassLens surface="pill" radius={999} />`, kluster tombol `<GlassLens surface="pill" radius={999} />`; kedua host ditambah `relative z-0`.
  - TabBar: `<GlassLens surface="bar" radius={999} />` (host sudah `fixed`).
  - Segmented dengan `glass`: `<GlassLens surface="segment" radius={999} />`, host ditambah `relative z-0`.
  - AuthVisual: setiap kartu yang memakai konstanta `glass` mendapat `<GlassLens surface="card" radius={20} />` dan `relative z-0` pada kartu.
- [ ] **Step 2: Verify di build** — `npx tsc --noEmit`, `npx vitest run` (seluruh suite hijau), `npm run build` sukses.
- [ ] **Step 3: Verify di panel browser (Chromium), halaman tanpa login** — `preview_start` dev server (bersihkan `.next/dev` bila CSS terlihat basi), buka `/masuk`: periksa bahwa kartu mendapat kelas `glass-live`, ada lapisan lensa di dalamnya, konsol tanpa galat atau peringatan hidrasi, dan ambil tangkapan layar. Expected: refraksi terlihat di tepi kartu; tidak ada blur ganda.
- [ ] **Step 4: Verify fallback** — di panel yang sama paksa `matchMedia` reduced-transparency tidak aktif lalu cek bahwa `supportsRefraction` salah di lingkungan non-Chromium tercakup tes Task 1; catat dalam ledger bahwa Safari dan iPhone tidak dapat diperiksa dari sini.
- [ ] **Step 5: Commit** `feat: refractive glass on header, tab bar, segments and auth cards (Chromium)`.

---

### Task 4: Dokumentasi

**Files:**
- Modify: `docs/knowledge/design-system.md`, `docs/knowledge/memory/session-handoff.md`
- Create: `docs/knowledge/memory/liquid-glass-quick-liquid.md`, tautan di `docs/knowledge/README.md`

- [ ] **Step 1: Tulis** `liquid-glass-quick-liquid.md` (frontmatter `title/tags/type/updated`; fakta + **Why** + **How to apply**; `[[wikilink]]`): lensa di dalam host, hanya Chromium, `glass-live`, cara menambah permukaan baru (`<GlassLens surface radius />` + host `relative z-0`), Safari tetap `.glass`, Tahap 2 belum dikerjakan. Tambahkan satu bagian di `design-system.md` dan satu baris di `session-handoff.md`; tautkan di `README.md`.
- [ ] **Step 2: Commit** `docs: quick-liquid glass notes`.
