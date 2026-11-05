import type { Metadata } from "next";
import { AnalyticsView } from "@/components/analytics/AnalyticsView";
import { PeriodProvider } from "@/components/analytics/Period";
import { ApprovalCard } from "@/components/pintasan/ApprovalCard";
import { Card, EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { WalletDialog } from "@/components/wallets/WalletForm";
import { RekapCard } from "@/components/wrapped/RekapCard";
import { dailyTotals, HEAT_MONTHS, monthBlocks } from "@/lib/heatmap";
import { localeOf } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n-server";
import { isoRange, periodFromParams } from "@/lib/period";
import { getActivityRows, getCategories, getTransactionsBetween, getWallets } from "@/lib/queries";
import { shiftMonth, todayWib, wibDate } from "@/lib/reports";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Analitik · TaMoney" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * Home = Analitik: heatmap, search + filters, spending/income, history, and last month's rekap at the bottom.
 * The server fetches one period (+ the previous one for comparison); filtering and sorting happen in AnalyticsView.
 */
export default async function AnalitikPage({ searchParams }: PageProps<"/">) {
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

  // A new user has nothing to analyse yet: start with the first wallet instead of an empty heatmap.
  if (!wallets.some((w) => !w.archived_at))
    return (
      <Card>
        <EmptyState icon="account_balance_wallet" title={t("Buat dompet pertama")}>
          <p className="max-w-xs text-[15px]">{t("Tambahkan tunai, rekening bank, atau e-wallet untuk mulai mencatat.")}</p>
          <div className="mt-3">
            <WalletDialog>
              <Icon name="add" className="text-[18px]" /> {t("Tambah Dompet")}
            </WalletDialog>
          </div>
        </EmptyState>
      </Card>
    );

  const inPeriod = (t: (typeof txs)[number]) => wibDate(t.occurred_at) >= period.start;

  return (
    <div className="space-y-8">
      <ApprovalCard supabase={supabase} />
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
      {/* Last month's rekap (Wrapped-style) */}
      <RekapCard month={shiftMonth(today.slice(0, 7), -1)} />
    </div>
  );
}
