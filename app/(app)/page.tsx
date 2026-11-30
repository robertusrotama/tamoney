import type { Metadata } from "next";
import { AnalyticsView } from "@/components/analytics/AnalyticsView";
import { PeriodProvider } from "@/components/analytics/Period";
import type { DashboardPlan } from "@/components/dashboard/DashboardView";
import { ApprovalCard } from "@/components/pintasan/ApprovalCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { WalletDialog } from "@/components/wallets/WalletForm";
import { monthLabel, nominalEnd, safePerDay } from "@/lib/budget";
import { dailyTotals, HEAT_MONTHS, monthBlocks } from "@/lib/heatmap";
import { localeOf } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n-server";
import { isoRange, periodFromParams } from "@/lib/period";
import { getPlanningState } from "@/lib/planning";
import { getActivityRows, getCategories, getHoldings, getTransactionsBetween, getWallets } from "@/lib/queries";
import { todayWib, wibDate } from "@/lib/reports";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Analitik · TaMoney" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const daysBetween = (a: string, b: string) => Math.round((new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 86_400_000);

/**
 * Home = Riwayat: heatmap, the For You card (this period's summary + its rekap), search + filters and the history.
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
  const [wallets, categories, txs, activity, holdings, planState, t] = await Promise.all([
    getWallets(supabase, true),
    getCategories(supabase),
    getTransactionsBetween(supabase, start, end),
    getActivityRows(supabase, heat.start, heat.end),
    getHoldings(supabase),
    getPlanningState(supabase),
    getT(),
  ]);

  // A new user has nothing to analyse yet: start with the first wallet instead of an empty heatmap.
  if (!wallets.some((w) => !w.archived_at))
    return (
      <section className="rounded-[24px] bg-card p-4 md:col-start-1 md:row-span-2 md:row-start-2 md:self-start">
        <EmptyState icon="account_balance_wallet" title={t("Buat dompet pertama")}>
          <p className="max-w-xs text-[15px]">{t("Tambahkan tunai, rekening bank, atau e-wallet untuk mulai mencatat.")}</p>
          <div className="mt-3">
            <WalletDialog>
              <Icon name="add" className="text-[18px]" /> {t("Tambah Dompet")}
            </WalletDialog>
          </div>
        </EmptyState>
      </section>
    );

  const inPeriod = (t: (typeof txs)[number]) => wibDate(t.occurred_at) >= period.start;

  let budget: DashboardPlan["budget"] = null;
  if (planState.current) {
    const { period: bp, range, usage } = planState.current;
    const endDate = range.end ?? nominalEnd(range.start, planState.payday);
    const spendable = usage.pos.filter((p) => !p.group.is_savings).reduce((a, p) => a + p.limit, 0);
    budget = {
      spendable,
      spent: usage.spent,
      left: spendable - usage.spent,
      safePerDay: safePerDay(usage.pos, planState.today, endDate),
      daysLeft: Math.max(0, daysBetween(planState.today, endDate) + 1),
      monthLabel: monthLabel(bp.month, localeOf(lang)),
    };
  }
  const dashboardPlan: DashboardPlan = {
    budget,
    bills: planState.bills,
    goals: planState.goals,
    owed: planState.owed,
  };

  return (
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
        activity={activity}
        holdings={holdings}
        plan={dashboardPlan}
        initial={{ q: one(sp.q), kategori: one(sp.kategori), dompet: one(sp.dompet), jenis: one(sp.jenis), urut: one(sp.urut), arah: one(sp.arah) }}
        approval={<ApprovalCard supabase={supabase} />}
      />
    </PeriodProvider>
  );
}
