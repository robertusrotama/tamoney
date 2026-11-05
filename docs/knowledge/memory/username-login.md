---
title: Username untuk login
tags: [auth, pengaturan, database]
type: decision
updated: 2026-11-05
---

Username opsional di `profiles.username` (huruf kecil `a-z 0-9 _ .`, 3–20 karakter, unik lewat index). Ditambah atau diganti di Pengaturan → Akun (`saveUsername`), dan bisa dipakai untuk masuk selain email. Form masuk satu kolom "Email atau username": ada `@` = email, selain itu = username.

**Why:** email panjang dan susah diingat; username lebih cepat diketik. Disimpan huruf kecil supaya unik tanpa peduli kapital, dan tanpa `@` supaya tidak pernah tertukar dengan email.

**How to apply:** `signIn` memanggil RPC `login_email(p_username)` (security definer, `execute` untuk anon) yang hanya mengembalikan satu email untuk satu username persis, lalu `signInWithPassword` memakai email itu. Username tak dikenal memberi galat sama dengan password salah. Trade-off: RPC bisa dipakai anon untuk menebak username → email; tidak ada service-role key di proyek ini, dan memeriksa password di SQL akan membuka celah tebak password tanpa rate limit. Skema akun tetap di Supabase Auth (email tetap kunci). Migrasi `20261105010000_username.sql`. Lihat [[database]], [[architecture]].
