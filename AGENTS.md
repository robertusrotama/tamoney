# TaMoney

Web app keuangan pribadi (Next.js + Supabase + Vercel).

- **Baca dulu:** `docs/knowledge/README.md` — vault Obsidian berisi PRD, desain, arsitektur, database, deployment, dan memory proyek.
- **Keputusan proyek baru** → tulis catatan di `docs/knowledge/memory/` (frontmatter `title/tags/type/updated`, fakta + **Why** + **How to apply**, `[[wikilink]]`), lalu tautkan di `README.md`.
- **Gaya kode:** skill Ponytail (`.agents/skills/ponytail/`).
- **Desain & motion:** token & komponen di `docs/knowledge/design-system.md`. Animasi pakai `motion/react`, bukan CSS transition.
- **Perintah:** `npm run dev` · `npm test` · `npm run build`
- **Aturan:** UI Bahasa Indonesia; nama TaMoney (bukan FinFlow); uang = rupiah utuh via `lib/money.ts`; zona waktu `Asia/Jakarta`; transfer bukan pemasukan/pengeluaran; wallet hanya diarsipkan, tidak dihapus.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
