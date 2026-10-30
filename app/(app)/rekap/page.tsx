import type { Metadata } from "next";
import { WrappedStory } from "@/components/wrapped/WrappedStory";
import { getTransactionsBetween } from "@/lib/queries";
import { monthKey, monthRange, shiftMonth, todayWib } from "@/lib/reports";
import { requireUser } from "@/lib/supabase/server";
import { buildWrapped } from "@/lib/wrapped";

export const metadata: Metadata = { title: "Rekap · TaMoney" };

/** Rekap bulanan (?bulan=YYYY-MM, default last month): the month's story, compared with the one before. */
export default async function RekapPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const today = todayWib();
  const thisMonth = today.slice(0, 7);
  const asked = typeof sp.bulan === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.bulan) && sp.bulan <= thisMonth ? sp.bulan : shiftMonth(thisMonth, -1);
  const before = shiftMonth(asked, -1);

  const { supabase } = await requireUser();
  const rows = await getTransactionsBetween(supabase, monthRange(before).start, monthRange(asked).end);
  const daysInMonth = new Date(Date.UTC(Number(asked.slice(0, 4)), Number(asked.slice(5, 7)), 0)).getUTCDate();
  const data = buildWrapped(
    asked,
    rows.filter((t) => monthKey(t.occurred_at) === asked),
    rows.filter((t) => monthKey(t.occurred_at) === before),
    asked === thisMonth ? Number(today.slice(8)) : daysInMonth,
  );
  const months = Array.from({ length: 12 }, (_, i) => shiftMonth(thisMonth, -i));

  return <WrappedStory key={asked} data={data} months={months} />;
}
