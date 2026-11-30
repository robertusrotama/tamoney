"use client";

import Link from "next/link";
import { CategoryDonut, CATEGORY_COLORS } from "@/components/analytics/Charts";
import { Delta } from "@/components/analytics/Delta";
import { PayBillButton } from "@/components/bills/PayBill";
import { Ring } from "@/components/goals/GoalList";
import { GoalMoneyButton } from "@/components/goals/GoalMoney";
import { useLocale, useT } from "@/components/I18n";
import { DismissOwedButton, SettleOwedButton } from "@/components/transactions/SettleOwed";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { dueLabel, dueStatus, monthTotal } from "@/lib/bills";
import { assetBreakdown, monthlyCashflow, savingRate, type ActivityRow } from "@/lib/dashboard";
import type { GoalWithProgress } from "@/lib/goals";
import type { OwedItem } from "@/lib/planning";
import { plLabel } from "@/lib/portfolio";
import { pctChange } from "@/lib/reports";
import type { Bill, Holding, Wallet } from "@/lib/types";
import { CashflowChart } from "./CashflowChart";

export type DashboardBudget = {
  spendable: number;
  spent: number;
  left: number;
  safePerDay: number;
  daysLeft: number;
  monthLabel: string;
};

export type DashboardPlan = {
  budget: DashboardBudget | null;
  bills: Bill[];
  goals: GoalWithProgress[];
  owed: OwedItem[];
};

export function DashboardView({
  periodLabel,
  today,
  now,
  before,
  breakdown,
  activity,
  wallets,
  holdings,
  plan,
  onOpenRiwayat,
  onPickCategory,
}: {
  periodLabel: string;
  today: string;
  now: { income: number; expense: number; net: number };
  before: { income: number; expense: number; net: number };
  breakdown: { categoryId: string; name: string; amount: number; share: number; deltaVsPrev: number | null }[];
  activity: ActivityRow[];
  wallets: Wallet[];
  holdings: Holding[];
  plan: DashboardPlan;
  onOpenRiwayat: () => void;
  onPickCategory: (categoryId: string) => void;
}) {
  const t = useT();
  const locale = useLocale();

  const activeWallets = wallets.filter((w) => !w.archived_at);
  const assets = assetBreakdown(activeWallets, holdings);
  const series = monthlyCashflow(activity, today.slice(0, 7), 12);
  const rate = savingRate(now.income, now.expense);
  const incDelta = pctChange(now.income, before.income);
  const expDelta = pctChange(now.expense, before.expense);

  const investTotal = assets.investPassive + assets.investStock;
  const assetTotal = Math.max(1, assets.totalAssets);
  const activeBills = plan.bills.filter((b) => !b.archived_at);
  const billMonthCost = monthTotal(activeBills, today.slice(0, 7));
  const activeGoals = plan.goals.filter((g) => !g.archived_at);

  const budget = plan.budget;
  const budgetRatio = budget && budget.spendable > 0 ? Math.min(100, Math.round((budget.spent / budget.spendable) * 100)) : 0;
  const budgetTone = !budget ? "bg-primary" : budget.left < 0 ? "bg-negative" : budgetRatio >= 80 ? "bg-warning" : "bg-primary";

  const topCategories = breakdown.slice(0, 4);
  const donutCategories = breakdown.slice(0, 6);
  const donutData = donutCategories.map((c) => ({ name: c.name, amount: c.amount }));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 md:min-h-0 md:overflow-y-auto md:pr-0.5">
      {/* 1. Hero card: period cashflow + 6/12-month trend */}
      <section className="rounded-[24px] bg-card p-5 lg:col-span-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-[18px] leading-tight">{t("Arus kas")}</h2>
            <p className="mt-0.5 text-[13px] text-on-surface-variant">{periodLabel}</p>
          </div>
          <button
            type="button"
            onClick={onOpenRiwayat}
            className="rounded-full px-2.5 py-1 text-[13px] font-medium text-primary hover:bg-primary-container focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            {t("Lihat riwayat")}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 border-b border-outline pb-5 sm:grid-cols-3">
          <div>
            <p className="text-[13px] text-on-surface-variant">{t("Pemasukan")}</p>
            <Money value={now.income} className="font-display mt-1 block text-[22px] leading-tight text-positive" />
            {incDelta !== null && (
              <div className="mt-1">
                <Delta value={incDelta} />
              </div>
            )}
          </div>
          <div>
            <p className="text-[13px] text-on-surface-variant">{t("Pengeluaran")}</p>
            <Money value={now.expense} className="font-display mt-1 block text-[22px] leading-tight" />
            {expDelta !== null && (
              <div className="mt-1">
                <Delta value={expDelta} invert />
              </div>
            )}
          </div>
          <div>
            <p className="text-[13px] text-on-surface-variant">{t("Arus kas bersih")}</p>
            <Money value={now.net} className={`font-display mt-1 block text-[22px] leading-tight ${now.net < 0 ? "text-negative" : ""}`} />
            {rate !== null && (
              <p className={`mt-1 text-[12px] font-medium tabular-nums ${rate < 0 ? "text-negative" : "text-on-surface-variant"}`}>
                {rate >= 0 ? t("Disimpan {pct}% dari pemasukan", { pct: rate }) : t("Pengeluaran melebihi pemasukan")}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4">
          <CashflowChart data={series} locale={locale} />
        </div>
      </section>

      {/* 2. Net worth & asset mix */}
      <section className="flex flex-col rounded-[24px] bg-card p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-[18px] leading-tight">{t("Kekayaan bersih")}</h2>
          <Link
            href="/dompet"
            className="rounded-full px-2 py-0.5 text-[13px] font-medium text-primary hover:bg-primary-container focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            {t("Dompet")}
          </Link>
        </div>

        <Money value={assets.netWorth} sensitive className="font-display mt-2 block text-[28px] leading-tight tracking-[-0.02em]" />

        {assets.totalAssets > 0 && (
          <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-inset" aria-hidden="true">
            {assets.saving > 0 && <div className="bg-primary" style={{ width: `${(assets.saving / assetTotal) * 100}%` }} />}
            {assets.other > 0 && <div className="bg-warning" style={{ width: `${(assets.other / assetTotal) * 100}%` }} />}
            {investTotal > 0 && <div className="bg-positive" style={{ width: `${(investTotal / assetTotal) * 100}%` }} />}
          </div>
        )}

        <div className="mt-4 divide-y divide-outline text-[14px]">
          <Link
            href="/dompet?tab=saving"
            className="flex items-center justify-between gap-3 py-2.5 hover:opacity-80 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            <span className="flex items-center gap-2 text-on-surface-variant">
              <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
              {t("Saving")}
            </span>
            <Money value={assets.saving} sensitive className="font-medium" />
          </Link>

          <Link
            href="/dompet?tab=other"
            className="flex items-center justify-between gap-3 py-2.5 hover:opacity-80 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            <span className="flex items-center gap-2 text-on-surface-variant">
              <span className="size-2 rounded-full bg-warning" aria-hidden="true" />
              {t("Tunai & lainnya")}
            </span>
            <Money value={assets.other} sensitive className="font-medium" />
          </Link>

          <Link
            href="/investasi"
            className="flex items-center justify-between gap-3 py-2.5 hover:opacity-80 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            <span className="flex items-center gap-2 text-on-surface-variant">
              <span className="size-2 rounded-full bg-positive" aria-hidden="true" />
              {t("Investasi")}
            </span>
            <span className="text-right">
              <Money value={investTotal} sensitive className="block font-medium" />
              {assets.investStock > 0 && assets.investPl !== 0 && (
                <span className={`block text-[12px] tabular-nums ${assets.investPl >= 0 ? "text-positive" : "text-negative"}`}>
                  {plLabel(assets.investPl, assets.investPlPct)}
                </span>
              )}
            </span>
          </Link>

          {(assets.debtUsed > 0 || assets.debtLimit !== null) && (
            <Link
              href="/dompet?tab=loan"
              className="flex items-center justify-between gap-3 py-2.5 hover:opacity-80 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <span className="flex items-center gap-2 text-on-surface-variant">
                <span className="size-2 rounded-full bg-negative" aria-hidden="true" />
                {t("Kredit terpakai")}
              </span>
              <span className="text-right">
                <Money value={assets.debtUsed} sensitive className="block font-medium text-negative" />
                {assets.debtLimit !== null && assets.debtLimit > 0 && (
                  <span className="block text-[12px] text-on-surface-variant tabular-nums">
                    {t("{pct}% dari limit", { pct: Math.round((assets.debtUsed / assets.debtLimit) * 100) })}
                  </span>
                )}
              </span>
            </Link>
          )}
        </div>
      </section>

      {/* 3. Expense categories */}
      <section className="flex flex-col rounded-[24px] bg-card p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-[18px] leading-tight">{t("Pengeluaran per kategori")}</h2>
          <span className="text-[12px] text-on-surface-variant">{periodLabel}</span>
        </div>

        {breakdown.length === 0 ? (
          <div className="my-auto py-4">
            <EmptyState icon="pie_chart" title={t("Belum ada pengeluaran")}>
              <p className="text-[14px]">{t("Pengeluaran yang dicatat di periode ini akan tampil di sini.")}</p>
            </EmptyState>
          </div>
        ) : (
          <>
            <div className="mt-2">
              <CategoryDonut data={donutData} onSelect={(i) => donutCategories[i] && onPickCategory(donutCategories[i].categoryId)} />
            </div>
            <div className="mt-2 divide-y divide-outline text-[14px]">
              {topCategories.map((c, i) => (
                <button
                  key={c.categoryId}
                  type="button"
                  onClick={() => onPickCategory(c.categoryId)}
                  className="flex w-full items-center justify-between gap-3 py-2 text-left hover:opacity-80 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium">{c.name}</span>
                    <span className="shrink-0 text-[12px] text-on-surface-variant tabular-nums">{Math.round(c.share * 100)}%</span>
                  </span>
                  <Money value={c.amount} className="shrink-0 font-medium" />
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      {/* 4. Unified planning & actionable items card (stacked full-width sections so titles, numbers, and action buttons never crowd) */}
      <section className="rounded-[24px] bg-card p-5 lg:col-span-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-[18px] leading-tight">{t("Rencana & perlu ditindak")}</h2>
          <Link
            href="/rencana"
            className="rounded-full px-2 py-0.5 text-[13px] font-medium text-primary hover:bg-primary-container focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            {t("Buka Rencana")}
          </Link>
        </div>

        <div className="mt-4 divide-y divide-outline">
          {/* Budget section */}
          <div className="pb-4">
            <Link
              href="/rencana?tab=budget"
              className="flex items-center justify-between text-[13px] font-medium text-on-surface-variant hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <span>{t("Budget periode ini")}</span>
              <Icon name="chevron_right" className="text-[16px]" />
            </Link>
            {budget ? (
              <div className="mt-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Money value={budget.left} className={`font-display text-[24px] leading-tight ${budget.left < 0 ? "text-negative" : ""}`} />
                  <p className="text-[13px] text-on-surface-variant tabular-nums">
                    {t("Aman")} <Money value={budget.safePerDay} className="font-medium text-on-surface" />/{t("hari")} ·{" "}
                    {t("{n} hari lagi", { n: budget.daysLeft })} · {t("Terpakai {pct}%", { pct: budgetRatio })}
                  </p>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-inset">
                  <div className={`h-full rounded-full ${budgetTone}`} style={{ width: `${budgetRatio}%` }} />
                </div>
              </div>
            ) : (
              <Link
                href="/rencana?tab=budget"
                className="mt-2.5 block rounded-[14px] bg-inset px-3.5 py-3 text-[13px] text-on-surface-variant hover:brightness-95 dark:hover:brightness-125"
              >
                {t("Catat gaji untuk membagi budget otomatis.")}{" "}
                <span className="font-semibold text-primary">{t("Mulai")}</span>
              </Link>
            )}
          </div>

          {/* Upcoming bills section */}
          <div className="py-4">
            <Link
              href="/rencana?tab=tagihan"
              className="flex items-center justify-between gap-2 text-[13px] font-medium text-on-surface-variant hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <span className="flex items-center gap-2">
                <span>{t("Tagihan berikutnya")}</span>
                {activeBills.length > 0 && (
                  <span className="font-normal tabular-nums">
                    · {t("Bulan ini:")} <Money value={billMonthCost} className="font-medium text-on-surface" />
                  </span>
                )}
              </span>
              <Icon name="chevron_right" className="text-[16px]" />
            </Link>
            {activeBills.length > 0 ? (
              <ul className="mt-2.5 divide-y divide-outline/60">
                {activeBills.slice(0, 3).map((b) => {
                  const st = dueStatus(b, today);
                  return (
                    <li key={b.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium">{b.name}</p>
                        <p
                          className={`text-[12px] tabular-nums ${
                            st.kind === "late" ? "text-negative" : st.kind === "soon" ? "text-warning" : "text-on-surface-variant"
                          }`}
                        >
                          {st.kind === "later" ? `${b.next_due.slice(8)}/${b.next_due.slice(5, 7)}` : dueLabel(st, t)} · <Money value={b.amount} />
                        </p>
                      </div>
                      <div className="shrink-0">
                        <PayBillButton bill={b} wallets={activeWallets} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Link
                href="/rencana?tab=tagihan"
                className="mt-2.5 block rounded-[14px] bg-inset px-3.5 py-3 text-[13px] text-on-surface-variant hover:brightness-95 dark:hover:brightness-125"
              >
                {t("Catat Netflix, kost, wifi, atau listrik.")}{" "}
                <span className="font-semibold text-primary">{t("Mulai")}</span>
              </Link>
            )}
          </div>

          {/* Goals section */}
          <div className={plan.owed.length > 0 ? "py-4" : "pt-4"}>
            <Link
              href="/rencana?tab=goals"
              className="flex items-center justify-between text-[13px] font-medium text-on-surface-variant hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <span>{t("Goals")}</span>
              <Icon name="chevron_right" className="text-[16px]" />
            </Link>
            {activeGoals.length > 0 ? (
              <ul className="mt-2.5 divide-y divide-outline/60">
                {activeGoals.slice(0, 3).map((g) => {
                  const pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
                  return (
                    <li key={g.id} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                      <Ring value={g.target > 0 ? g.saved / g.target : 0} size={40}>
                        <Icon name={g.icon} className="text-[17px] text-primary" filled />
                      </Ring>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium">{g.name}</p>
                        <p className="text-[12px] text-on-surface-variant tabular-nums">
                          <Money value={g.saved} /> · {pct}%
                        </p>
                      </div>
                      <div className="shrink-0">
                        <GoalMoneyButton goal={g} wallets={activeWallets} mode="setor" />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Link
                href="/rencana?tab=goals"
                className="mt-2.5 block rounded-[14px] bg-inset px-3.5 py-3 text-[13px] text-on-surface-variant hover:brightness-95 dark:hover:brightness-125"
              >
                {t("Buat goal seperti dana darurat atau liburan.")}{" "}
                <span className="font-semibold text-primary">{t("Mulai")}</span>
              </Link>
            )}
          </div>

          {/* Owed / Tagih ke teman: only rendered when real unsettled items exist */}
          {plan.owed.length > 0 && (
            <div className="pt-4">
              <p className="text-[13px] font-medium text-on-surface-variant">{t("Tagih ke teman")}</p>
              <ul className="mt-2.5 divide-y divide-outline/60">
                {plan.owed.slice(0, 4).map((o) => {
                  const label = o.owed_note || o.note || o.category_name || t("Tagihan teman");
                  return (
                    <li key={o.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium">{label}</p>
                        {o.owed_amount > 0 && <Money value={o.owed_amount} className="text-[12px] text-warning" />}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <DismissOwedButton txId={o.id} label={label} />
                        <SettleOwedButton owed={o} wallets={activeWallets} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
