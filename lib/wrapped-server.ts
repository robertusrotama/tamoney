import "server-only";
import { getTransactionsBetween } from "./queries";
import { monthKey, monthRange, shiftMonth } from "./reports";
import type { Supabase } from "./supabase/server";
import { buildWrapped, type Wrapped } from "./wrapped";

/** One month's rekap, compared with the month before (the running month averages over the days so far). */
export async function getWrapped(sb: Supabase, month: string, today: string): Promise<Wrapped> {
  const before = shiftMonth(month, -1);
  const rows = await getTransactionsBetween(sb, monthRange(before).start, monthRange(month).end);
  const inMonth = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  return buildWrapped(
    month,
    rows.filter((t) => monthKey(t.occurred_at) === month),
    rows.filter((t) => monthKey(t.occurred_at) === before),
    month === today.slice(0, 7) ? Number(today.slice(8)) : inMonth,
  );
}
