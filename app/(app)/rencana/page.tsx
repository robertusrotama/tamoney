import type { Metadata } from "next";
import { RencanaView, type BudgetData } from "@/components/plan/RencanaView";
import { monthLabel, nominalEnd, rangeLabel, safePerDay } from "@/lib/budget";
import { localeOf } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n-server";
import { isoRange } from "@/lib/period";
import { getPlanningState, loadPeriodView } from "@/lib/planning";
import { posDetails } from "@/lib/pos-detail";
import { getBillPayments, getCategories, getTransactionsBetween, getWallets } from "@/lib/queries";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Rencana · TaMoney" };

const daysBetween = (a: string, b: string) => Math.round((new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 86_400_000);

export default async function RencanaPage({ searchParams }: PageProps<"/rencana">) {
  const { supabase } = await requireUser();
  const [s, allWallets, categories, payments, sp, t, lang] = await Promise.all([
    getPlanningState(supabase),
    getWallets(supabase, true),
    getCategories(supabase),
    getBillPayments(supabase),
    searchParams,
    getT(),
    getLang(),
  ]);
  const locale = localeOf(lang);
  const wallets = allWallets.filter((w) => !w.archived_at);

  let budget: BudgetData | null = null;
  if (s.current) {
    const wanted = typeof sp.periode === "string" ? s.periods.findIndex((p) => p.month.startsWith(sp.periode as string)) : -1;
    const view = wanted >= 0 && wanted !== s.current.index ? await loadPeriodView(supabase, s, wanted) : s.current;
    const { period, range, usage } = view;
    const end = range.end ?? nominalEnd(range.start, s.payday);
    const { start, end: endIso } = isoRange(range.start, range.end ?? s.today);
    const rows = await getTransactionsBetween(supabase, start, endIso);
    budget = {
      month: period.month.slice(0, 7),
      monthLabel: monthLabel(period.month, locale),
      caption: t("Gaji {month} · {range}", { month: monthLabel(period.month, locale), range: rangeLabel(range.start, end, locale) }),
      periodId: period.id,
      periodOptions: [...s.periods].reverse().map((p) => ({ value: p.month.slice(0, 7), label: monthLabel(p.month, locale) })),
      salary: period.salary,
      topup: period.topup ?? 0,
      spent: usage.spent,
      leftover: period.salary + (period.topup ?? 0) - usage.spent,
      running: range.end === null,
      safePerDay: safePerDay(usage.pos, s.today, end),
      daysLeft: Math.max(0, daysBetween(s.today, end) + 1),
      saved: usage.pos.find((p) => p.group.is_savings)?.used ?? 0,
      pos: usage.pos,
      unassigned: usage.unassigned,
      goalNeed: s.goals.reduce((a, g) => a + g.need, 0),
      details: posDetails(
        usage.pos.map((p) => p.group),
        categories,
        rows,
        s.goals,
        t("Setoran goal"),
      ),
    };
  }

  return (
    <RencanaView
      budget={budget}
      salaryProps={{ groups: s.groups, periods: s.periods, wallets, today: s.today, payday: s.payday, salaryWallet: s.salaryWallet }}
      goals={s.goals}
      goalTxs={s.goalTxs}
      bills={s.bills}
      payments={payments}
      wallets={wallets}
      allWallets={allWallets}
      categories={categories}
      today={s.today}
      payday={s.payday}
      periodMonth={s.periodMonth}
    />
  );
}
