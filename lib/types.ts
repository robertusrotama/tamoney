export type TxKind = "income" | "expense" | "transfer";
export type WalletType = "cash" | "bank" | "ewallet" | "credit" | "paylater" | "investment" | "stock" | "other";

export type Wallet = {
  id: string;
  name: string;
  type: WalletType;
  initial_balance: number;
  archived_at: string | null;
  balance: number;
  color: string | null;
  pattern: string | null;
  /** Key of a bank logo (lib/bank-logos.ts); null = follow the name (lib/bank-logo-match.ts), "none" = no logo. */
  logo: string | null;
  /** Last 4 digits when card details are stored (bank/credit); the rest is encrypted server-side. */
  card_last4: string | null;
  /** Credit limit of a credit card / Pay Later wallet; null = not filled in (and for every other type). */
  credit_limit: number | null;
  /** Active investment (stock) wallet: the wallet that holds its buying power; null for every other type. */
  funding_wallet_id: string | null;
  /** Active investment wallet: what the positions cost (`balance` is what they are worth); null for every other type. */
  invested: number | null;
};

/** One stock position in an active investment wallet. `shares` are lembar (1 lot = 100); prices are per lembar, whole rupiah. */
export type Holding = {
  id: string;
  wallet_id: string;
  symbol: string;
  shares: number;
  avg_price: number;
  last_price: number | null;
  last_price_at: string | null;
};

export type Category = {
  id: string;
  kind: "income" | "expense";
  name: string;
  icon: string;
  budget_group_id: string | null;
  /** The words offered as Catatan chips for this category (Pengaturan → Kategori). */
  subcategories: Subcategory[];
};

export type Subcategory = { id: string; name: string };

export type Tx = {
  id: string;
  kind: TxKind;
  amount: number;
  wallet_id: string;
  to_wallet_id: string | null;
  category_id: string | null;
  note: string | null;
  occurred_at: string;
  goal_id?: string | null;
  bill_id?: string | null;
  budget_period_id?: string | null;
  /** Expense: part others owe you ("Tagih ke teman"); settled when paid back. Income: reimburses_id = that expense. */
  owed_amount?: number | null;
  owed_note?: string | null;
  owed_settled_at?: string | null;
  reimburses_id?: string | null;
  /** Lampiran (struk, bukti): paths in the private bucket tx-attachments. */
  attachments?: string[];
};

export type BudgetGroup = { id: string; name: string; icon: string; pct_bp: number; is_savings: boolean; sort: number; archived_at?: string | null };
/** allocations: group id → rupiah, as set at salary time; topup = income later put into this period's budget. */
export type BudgetPeriod = { id: string; month: string; start_date: string; salary: number; income_tx_id: string | null; allocations: Record<string, number>; topup?: number };
export type Cadence = "weekly" | "monthly" | "yearly";
export type Bill = {
  id: string;
  name: string;
  icon: string;
  logo_url: string | null;
  cover_url: string | null;
  amount: number;
  category_id: string;
  wallet_id: string;
  cadence: Cadence;
  due_day: number | null;
  next_due: string;
  remind_days: number;
  /** On: the expense is recorded from `wallet_id` on the due date (process_auto_debits). */
  auto_debit: boolean;
  archived_at: string | null;
};
export type Goal = {
  id: string;
  name: string;
  icon: string;
  cover_url: string | null;
  target: number;
  initial_amount: number;
  due_date: string | null;
  monthly_amount: number | null;
  wallet_id: string;
  source_wallet_id: string | null;
  achieved_at: string | null;
  archived_at: string | null;
  created_at: string;
};

export const WALLET_TYPE_LABEL: Record<WalletType, string> = {
  cash: "Tunai",
  bank: "Debit",
  ewallet: "E-Wallet",
  credit: "Kartu Kredit",
  paylater: "Pay Later",
  investment: "Investasi Pasif",
  stock: "Investasi Aktif",
  other: "Lainnya",
};
