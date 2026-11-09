import type { WalletType } from "./types";

// Dompet tabs: Saving (debit, e-wallet, cash), Loan (credit card, Pay Later), Other (the rest).
// Investasi (passive + active investment wallets) is its own page, level with Dompet; it has no ?tab=.
export type WalletGroup = "saving" | "loan" | "other" | "investasi";

export const GROUP_TYPES: Record<WalletGroup, WalletType[]> = {
  saving: ["bank", "ewallet", "cash"],
  loan: ["credit", "paylater"],
  other: ["other"],
  investasi: ["investment", "stock"],
};

export const walletGroup = (type: WalletType): WalletGroup =>
  type === "credit" || type === "paylater" ? "loan" : type === "investment" || type === "stock" ? "investasi" : type === "other" ? "other" : "saving";
export const isLoan = (type: WalletType) => walletGroup(type) === "loan";

/** An Investasi Aktif wallet is worth its positions, so income, expense and transfers on it would change no balance: it is left out of Catat. */
export const canTransact = (type: WalletType) => type !== "stock";

/** A buy/sell transfer (or any transaction) with a stock wallet on either side: it is kept in step with the positions by Beli/Jual, not edited by hand. */
export const touchesStock = (tx: { wallet_id: string; to_wallet_id: string | null }, wallets: { id: string; type: WalletType }[]) =>
  wallets.some((w) => w.type === "stock" && (w.id === tx.wallet_id || w.id === tx.to_wallet_id));

/** Moving a wallet between loan and non-loan flips what its number means (owed vs owned): then the balance is left alone. */
export const balanceCarriesOver = (from: WalletType, to: WalletType) => isLoan(from) === isLoan(to);

/** The type the add form opens on when you tap Tambah from a tab. */
export const defaultTypeForTab = (tab: WalletGroup): WalletType => ({ saving: "cash", loan: "credit", other: "other", investasi: "investment" } as const)[tab];

/** ?tab= on Dompet: anything unknown opens Saving. */
export const walletTab = (v: string | null | undefined): WalletGroup => (v === "loan" || v === "other" ? v : "saving");

/** Money you have: loans (credit limit, Pay Later) are not part of it. */
export const totalBalance = (wallets: { type: WalletType; balance: number }[]) => wallets.reduce((s, w) => (isLoan(w.type) ? s : s + w.balance), 0);

/** A loan wallet's balance is minus what is owed. Used never goes below 0 and available never below 0; no limit = no available. */
export function loanUsage(balance: number, limit: number | null): { used: number; available: number | null } {
  const used = Math.max(0, -balance);
  return { used, available: limit === null ? null : Math.max(0, limit - used) };
}

/** The form asks a loan wallet for "terpakai"; the database keeps it as a negative balance. */
export const storedBalance = (type: WalletType, input: number) => (isLoan(type) ? 0 - input || 0 : input);
export const shownBalance = (type: WalletType, balance: number) => (isLoan(type) ? Math.max(0, -balance) : balance);
