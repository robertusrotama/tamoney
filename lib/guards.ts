import type { WalletType } from "./types";
import { isLoan } from "./wallet-groups";

/**
 * Wallets a write may use: the user's active wallets, plus (on edit) the ones the row already had,
 * so old transactions on an archived wallet stay editable.
 */
export function walletError(requested: string[], activeOwned: string[], keep: string[] = []): string | null {
  const ok = requested.every((id) => activeOwned.includes(id) || keep.includes(id));
  return ok ? null : "Dompet tidak ditemukan atau sudah diarsipkan";
}

/**
 * Changing a wallet's type must not make money vanish from the total: an Investasi Aktif (stock) wallet is worth its
 * positions, not its balance, so one that still holds money can't become it; and a wallet that is some stock wallet's
 * buying power can't become a stock or loan wallet (sale proceeds would land where they are never counted).
 */
export function stockRetypeError(c: { prevType: WalletType; newType: WalletType; balance: number; fundsStock: boolean }): string | null {
  if (c.prevType === c.newType) return null;
  if (c.fundsStock && (c.newType === "stock" || isLoan(c.newType))) return "Dompet ini jadi buying power dompet saham, jenisnya tidak bisa diubah ke itu";
  if (c.newType === "stock" && c.balance !== 0) return "Kosongkan saldo dompet ini dulu sebelum menjadikannya Investasi Aktif";
  return null;
}

/** A goal deposit/withdrawal must move money into or out of the goal's own wallet. */
export function goalTransferError(goalWalletId: string, from: string, to: string): string | null {
  return from === goalWalletId || to === goalWalletId ? null : "Goal tidak valid";
}
