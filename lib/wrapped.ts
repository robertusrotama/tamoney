import { categoryBreakdown, isRefund, monthTotals, pctChange, wibDate, type ReportTx } from "./reports";

export type WrappedTx = ReportTx & { note?: string | null };

/** Rekap bulanan ("Wrapped"): one month's story in numbers, compared with the month before. */
export type Wrapped = {
  month: string; // "YYYY-MM"
  income: number;
  expense: number;
  saved: number; // income − expense (negative = spent more than came in)
  savedRate: number | null; // saved / income
  txCount: number;
  perDay: number; // average spending per day
  top: { name: string; amount: number; share: number }[]; // biggest spending categories, max 3
  expenseDelta: number | null; // vs previous month
  incomeDelta: number | null;
  prevExpense: number;
  biggestRise: { name: string; diff: number } | null; // category that grew the most vs previous month
  topDay: { date: string; amount: number } | null; // most expensive day
  biggestTx: { label: string; amount: number; date: string } | null;
};

/** `days` = days counted for the daily average (whole month, or days so far for the running month). */
export function buildWrapped(month: string, rows: WrappedTx[], prevRows: WrappedTx[], days: number): Wrapped {
  const now = monthTotals(rows);
  const prev = monthTotals(prevRows);
  const cats = categoryBreakdown(rows, prevRows).filter((c) => c.amount > 0);
  const prevCats = new Map(categoryBreakdown(prevRows, []).map((c) => [c.categoryId, c.amount]));

  let biggestRise: Wrapped["biggestRise"] = null;
  for (const c of cats) {
    const diff = c.amount - (prevCats.get(c.categoryId) ?? 0);
    if (diff > 0 && (!biggestRise || diff > biggestRise.diff)) biggestRise = { name: c.name, diff };
  }

  const byDay = new Map<string, number>();
  let biggestTx: Wrapped["biggestTx"] = null;
  for (const t of rows) {
    if (t.kind !== "expense" && !isRefund(t)) continue;
    const day = wibDate(t.occurred_at);
    byDay.set(day, (byDay.get(day) ?? 0) + (isRefund(t) ? -t.amount : t.amount));
    if (t.kind === "expense" && (!biggestTx || t.amount > biggestTx.amount))
      biggestTx = { label: t.note || t.category_name || "", amount: t.amount, date: day };
  }
  const topDay = [...byDay].reduce<Wrapped["topDay"]>((m, [date, amount]) => (amount > 0 && (!m || amount > m.amount) ? { date, amount } : m), null);

  return {
    month,
    income: now.income,
    expense: now.expense,
    saved: now.net,
    savedRate: now.income > 0 ? now.net / now.income : null,
    txCount: rows.filter((t) => t.kind !== "transfer").length,
    perDay: days > 0 ? Math.round(now.expense / days) : 0,
    top: [...cats]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3)
      .map(({ name, amount, share }) => ({ name, amount, share })),
    expenseDelta: pctChange(now.expense, prev.expense),
    incomeDelta: pctChange(now.income, prev.income),
    prevExpense: prev.expense,
    biggestRise,
    topDay,
    biggestTx,
  };
}
