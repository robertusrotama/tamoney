import { investmentInsight } from "./portfolio";
import { isRefund, monthKey, shiftMonth } from "./reports";
import type { Holding, Wallet } from "./types";
import { loanUsage, walletGroup } from "./wallet-groups";

export type ActivityRow = {
  occurred_at: string;
  kind: string;
  amount: number;
  reimburses_id?: string | null;
};

export type MonthlyPoint = {
  month: string;
  income: number;
  expense: number;
  net: number;
};

export type AssetBreakdown = {
  saving: number;
  other: number;
  investPassive: number;
  investStock: number;
  investPl: number;
  investPlPct: number | null;
  totalAssets: number;
  debtUsed: number;
  debtLimit: number | null;
  netWorth: number;
};

/** Monthly income vs expense series ending at `endMonth` ("YYYY-MM"). Transfers are excluded; refunds reduce expense. */
export function monthlyCashflow(rows: ActivityRow[], endMonth: string, months: number): MonthlyPoint[] {
  const keys = Array.from({ length: months }, (_, i) => shiftMonth(endMonth, i - (months - 1)));
  const byMonth = new Map<string, { income: number; expense: number }>(keys.map((m) => [m, { income: 0, expense: 0 }]));

  for (const r of rows) {
    const bucket = byMonth.get(monthKey(r.occurred_at));
    if (!bucket) continue;
    if (isRefund(r)) bucket.expense -= Number(r.amount);
    else if (r.kind === "income") bucket.income += Number(r.amount);
    else if (r.kind === "expense") bucket.expense += Number(r.amount);
  }

  return keys.map((month) => {
    const { income, expense } = byMonth.get(month)!;
    return { month, income, expense, net: income - expense };
  });
}

/** Active asset mix and net worth: saving + cash/other + passive investments + priced stock holdings, minus credit used. */
export function assetBreakdown(wallets: Wallet[], holdings: Holding[]): AssetBreakdown {
  const active = wallets.filter((w) => !w.archived_at);
  let saving = 0;
  let other = 0;
  let debtUsed = 0;
  let debtLimit = 0;
  let hasLimit = false;

  for (const w of active) {
    const g = walletGroup(w.type);
    if (g === "saving") saving += w.balance;
    else if (g === "other") other += w.balance;
    else if (g === "loan") {
      debtUsed += loanUsage(w.balance, w.credit_limit).used;
      if (w.credit_limit !== null) {
        debtLimit += w.credit_limit;
        hasLimit = true;
      }
    }
  }

  const inv = investmentInsight(active, holdings);
  const investPassive = inv?.passive ?? 0;
  const investStock = inv?.stocks.value ?? 0;
  const investPl = inv?.stocks.pl ?? 0;
  const investPlPct = inv?.stocks.plPct ?? null;
  const totalAssets = saving + other + investPassive + investStock;

  return {
    saving,
    other,
    investPassive,
    investStock,
    investPl,
    investPlPct,
    totalAssets,
    debtUsed,
    debtLimit: hasLimit ? debtLimit : null,
    netWorth: totalAssets - debtUsed,
  };
}

/** Integer percentage of income saved in a period; null when income is zero or negative. */
export function savingRate(income: number, expense: number): number | null {
  if (income <= 0) return null;
  return Math.round(((income - expense) / income) * 100);
}
