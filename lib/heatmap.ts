import { wibDate } from "./reports";

// Calendar heatmap for Analitik: one block per month, Monday-first weeks. All dates are WIB ("YYYY-MM-DD").
/** How many months the Analitik heatmap scrolls back through. */
export const HEAT_MONTHS = 12;

export type MonthBlock = { month: string; weeks: (string | null)[][] };

const pad = (n: number) => String(n).padStart(2, "0");

/** The last `count` months (oldest first, the month of `today` last); cells outside a month are null. */
export function monthBlocks(today: string, count: number): MonthBlock[] {
  const year = Number(today.slice(0, 4));
  const month0 = Number(today.slice(5, 7)) - 1;
  return Array.from({ length: count }, (_, i) => {
    const first = new Date(Date.UTC(year, month0 - (count - 1 - i), 1));
    const y = first.getUTCFullYear();
    const m = first.getUTCMonth();
    const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7; // Monday = 0
    const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, d) => `${y}-${pad(m + 1)}-${pad(d + 1)}`)];
    while (cells.length % 7) cells.push(null);
    const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
    return { month: `${y}-${pad(m + 1)}`, weeks };
  });
}

/** 0 (nothing) … 4 (the busiest day). Square-root scale so one huge day doesn't flatten all the others. */
export function heatLevel(amount: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (amount <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil(4 * Math.sqrt(amount / max)))) as 1 | 2 | 3 | 4;
}

export type DailyTotals = { expense: Record<string, number>; income: Record<string, number> };

/** Per-WIB-day sums of expenses and income; transfers are neither. */
export function dailyTotals(rows: { occurred_at: string; kind: string; amount: number }[]): DailyTotals {
  const out: DailyTotals = { expense: {}, income: {} };
  for (const r of rows) {
    if (r.kind !== "expense" && r.kind !== "income") continue;
    const day = wibDate(r.occurred_at);
    out[r.kind][day] = (out[r.kind][day] ?? 0) + Number(r.amount);
  }
  return out;
}

