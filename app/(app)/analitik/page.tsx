import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { AnalyticsView } from "@/components/analytics/AnalyticsView";
import { PeriodProvider } from "@/components/analytics/Period";
import { dailyTotals, HEAT_MONTHS, monthBlocks } from "@/lib/heatmap";
import { localeOf } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n-server";
import { isoRange, periodFromParams } from "@/lib/period";
import { getActivityRows, getCategories, getTransactionsBetween, getWallets } from "@/lib/queries";
import { todayWib, wibDate } from "@/lib/reports";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Analitik · TaMoney" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Server: fetch one period (+ the previous one for comparison). Filtering/sorting happen in AnalyticsView. */
export default async function AnalitikPage({ searchParams }: PageProps<"/analitik">) {
  const sp = await searchParams;
  const today = todayWib();
  const lang = await getLang();
  const period = periodFromParams(sp, today, localeOf(lang));
  const { start, end } = isoRange(period.prev.start, period.end);

  const { supabase } = await requireUser();
  const heat = isoRange(`${monthBlocks(today, HEAT_MONTHS)[0].month}-01`, today);
  const [wallets, categories, txs, activity, t] = await Promise.all([
    getWallets(supabase, true),
    getCategories(supabase),
    getTransactionsBetween(supabase, start, end),
    getActivityRows(supabase, heat.start, heat.end),
    getT(),
  ]);
  const inPeriod = (t: (typeof txs)[number]) => wibDate(t.occurred_at) >= period.start;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <h1 className="large-title">{t("Analitik")}</h1>
        <Link href="/rekap" className="inline-flex items-center gap-1.5 rounded-full bg-primary-container px-4 py-2 text-[15px] font-semibold text-primary">
          <Icon name="auto_awesome" className="text-[16px]" /> {t("Rekap bulanan")}
        </Link>
      </div>
      <PeriodProvider>
        <AnalyticsView
          key={`${period.start}_${period.end}`}
          rows={txs.filter(inPeriod)}
          prevRows={txs.filter((t) => !inPeriod(t))}
          wallets={wallets}
          categories={categories}
          period={period}
          today={today}
          heat={dailyTotals(activity)}
          initial={{ q: one(sp.q), kategori: one(sp.kategori), dompet: one(sp.dompet), jenis: one(sp.jenis), urut: one(sp.urut), arah: one(sp.arah) }}
        />
      </PeriodProvider>
    </div>
  );
}
