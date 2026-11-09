---
title: dompet-saving-loan-other
tags: [tamoney, memory]
type: decision
updated: 2026-11-04
---

Halaman Dompet punya tiga sub-menu: **Saving** (debit/`bank`, e-wallet; **tunai pindah ke Other** sejak 2026-11-09), **Loan** (tab berlabel **Credits** sejak 2026-11-09, nilai `?tab=loan` tetap; kartu kredit dan **Pay Later**, tipe baru `paylater`), **Other** (lainnya; sejak 2026-11-09 dompet investasi pindah ke menu **Investasi** sendiri — [[dompet-investasi]]). Kartu Loan menampilkan **Limit** (kolom `wallets.credit_limit`) dan baris "Terpakai · Tersedia". **Saldo total** hanya Saving + Other; uang Loan tidak ikut.

**Why:** Kartu kredit dan Pay Later adalah batas pinjaman, bukan uang yang dimiliki; menghitungnya ke saldo total menyesatkan (2026-11-04).

**How to apply:** Aturan di `lib/wallet-groups.ts` (dites): `walletGroup`, `totalBalance`, `loanUsage` (terpakai = max(0, −saldo); tersedia = max(0, limit − terpakai); limit kosong → tanpa tersedia). Saldo dompet Loan tetap negatif di database (`storedBalance`/`shownBalance`): form meminta "Terpakai saat ini" positif. Label `bank` di UI sekarang "Debit". Kartu kredit lama punya limit kosong ("Belum diisi") sampai diisi lewat Ubah. Lihat [[balance-from-view]], [[wallet-archive-not-delete]], [[nav-tiga-menu]].
