import type { Metadata } from "next";
import { WrappedStory } from "@/components/wrapped/WrappedStory";
import { shiftMonth, todayWib } from "@/lib/reports";
import { requireUser } from "@/lib/supabase/server";
import { getWrapped } from "@/lib/wrapped-server";

export const metadata: Metadata = { title: "Rekap · TaMoney" };

/** Rekap bulanan (?bulan=YYYY-MM, default last month): the month's story, compared with the one before. */
export default async function RekapPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const today = todayWib();
  const thisMonth = today.slice(0, 7);
  const asked = typeof sp.bulan === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.bulan) && sp.bulan <= thisMonth ? sp.bulan : shiftMonth(thisMonth, -1);
  const { supabase } = await requireUser();
  const data = await getWrapped(supabase, asked, today);
  const months = Array.from({ length: 12 }, (_, i) => shiftMonth(thisMonth, -i));

  return <WrappedStory key={asked} data={data} months={months} />;
}
