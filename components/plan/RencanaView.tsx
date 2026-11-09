"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { dayHeader } from "@/components/analytics/AnalyticsView";
import { Alert } from "@/components/ui/Alert";
import { BillDetail } from "@/components/bills/BillDetail";
import { BillDialog, BillForm } from "@/components/bills/BillForm";
import { PeriodPicker, PosRow } from "@/components/budget/PosRow";
import {
  DeleteSalaryButton,
  nextSalaryMonth,
  SalaryButton,
  SalaryForm,
} from "@/components/budget/SalaryForm";
import { GoalCard, Ring } from "@/components/goals/GoalList";
import { GoalDialog, GoalForm } from "@/components/goals/GoalForm";
import { useLocale, useT } from "@/components/I18n";
import { TxActions } from "@/components/transactions/TxActions";
import { TxCard, useOpenRow } from "@/components/transactions/TxCard";
import { Button } from "@/components/ui/Button";
import { Dialog, useDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FlipPanel } from "@/components/ui/FlipPanel";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { setBillArchived } from "@/lib/actions/bills";
import { setGoalArchived } from "@/lib/actions/goals";
import { dueLabel, dueStatus } from "@/lib/bills";
import type { PosUsage } from "@/lib/budget";
import { groupTxs } from "@/lib/drilldown";
import type { GoalWithProgress } from "@/lib/goals";
import { formatRupiah } from "@/lib/money";
import { planTab, type PlanTab } from "@/lib/plan-tab";
import type { PosDetail } from "@/lib/pos-detail";
import type {
  Bill,
  BudgetGroup,
  BudgetPeriod,
  Category,
  Wallet,
} from "@/lib/types";
import type { BillPayment } from "@/lib/queries";

type SalaryProps = {
  groups: BudgetGroup[];
  periods: BudgetPeriod[];
  wallets: Wallet[];
  today: string;
  payday: number;
  salaryWallet: string | null;
};

export type BudgetData = {
  /** "YYYY-MM" of the period shown */
  month: string;
  monthLabel: string;
  /** "Gaji Mei 2026 · 25 Apr – 24 Mei" */
  caption: string;
  periodId: string;
  periodOptions: { value: string; label: string }[];
  salary: number;
  topup: number;
  spent: number;
  leftover: number;
  running: boolean;
  safePerDay: number;
  daysLeft: number;
  saved: number;
  pos: PosUsage[];
  unassigned: number;
  goalNeed: number;
  details: Record<string, PosDetail>;
};

const days = (a: string, b: string) =>
  Math.round(
    (new Date(`${b}T00:00:00Z`).getTime() -
      new Date(`${a}T00:00:00Z`).getTime()) /
      86_400_000,
  );
const shortDate = (d: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${d}T00:00:00Z`));
const RECENT = 40; // transactions listed under a pos

/** A list row you press to open its detail on the right; the open one is tinted. */
function Pick({
  on,
  label,
  onPick,
  children,
}: {
  on: boolean;
  label: string;
  onPick: () => void;
  children: ReactNode;
}) {
  return (
    <motion.button
      type="button"
      onClick={onPick}
      aria-pressed={on}
      aria-label={label}
      whileTap={{ scale: 0.98 }}
      transition={{ type: "spring", bounce: 0, duration: 0.3 }}
      className={`w-full overflow-hidden rounded-[16px] text-left outline-none focus-visible:ring-2 focus-visible:ring-primary ${on ? "bg-primary-container" : "bg-inset"}`}
    >
      {children}
    </motion.button>
  );
}

const TILE = {
  ok: "bg-primary-container text-primary",
  warn: "bg-warning-container text-warning",
  over: "bg-negative-container text-negative",
  saved: "bg-positive-container text-positive",
};

/** A budget pos as a square: its logo over its name. A row of squares you scroll sideways on phones, a 3-column grid on desktop. */
function PosTile({
  on = false,
  label,
  icon,
  level,
  onPick,
  href,
}: {
  on?: boolean;
  label: string;
  icon: string;
  level?: PosUsage["level"];
  onPick?: () => void;
  href?: string;
}) {
  const cls = `flex aspect-square w-[92px] snap-start flex-col items-center justify-center gap-2 rounded-[16px] p-2 text-center outline-none focus-visible:ring-2 focus-visible:ring-primary md:w-auto ${on ? "bg-primary-container" : "bg-inset"}`;
  const body = (
    <>
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-[12px] ${level ? TILE[level] : "bg-surface-dim text-on-surface-variant"}`}
      >
        <Icon name={icon} className="text-[22px]" filled />
      </span>
      <span className="line-clamp-2 w-full text-[13px] leading-tight break-words">
        {label}
      </span>
    </>
  );
  return href ? (
    <Link href={href} className={`${cls} hover:bg-surface-dim`}>
      {body}
    </Link>
  ) : (
    <motion.button
      type="button"
      onClick={onPick}
      aria-pressed={on}
      aria-label={label}
      whileTap={{ scale: 0.96 }}
      transition={{ type: "spring", bounce: 0, duration: 0.3 }}
      className={cls}
    >
      {body}
    </motion.button>
  );
}

/** Rows of items hidden from the list (archived goals or bills) with a restore button each. */
function ArchivedBar({
  title,
  items,
  restore,
}: {
  title: string;
  items: { id: string; name: string; icon: string; right?: ReactNode }[];
  restore: (id: string) => Promise<unknown>;
}) {
  const t = useT();
  const d = useDialog();
  const [pending, start] = useTransition();
  if (items.length === 0) return null;
  return (
    <section className="flex shrink-0 items-center justify-between gap-3 rounded-[28px] bg-card py-3 pr-3 pl-6">
      <p className="flex items-center gap-2 text-[14px] text-on-surface-variant">
        <span
          aria-hidden
          className="size-2 shrink-0 rounded-full bg-on-surface-variant"
        />
        {t("{n} diarsipkan", { n: items.length })}
      </p>
      <button
        type="button"
        onClick={d.show}
        className="flex h-9 shrink-0 items-center rounded-full bg-inset px-[18px] text-[14px] font-medium hover:bg-surface-dim focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
      >
        {t("Lihat")}
      </button>
      <Dialog open={d.open} origin={d.origin} onClose={d.close} title={title}>
        <ul className="overflow-hidden rounded-[16px] bg-inset">
          {items.map((i) => (
            <li
              key={i.id}
              className="flex items-center gap-3 border-b border-outline px-4 py-2.5 last:border-0"
            >
              <Icon
                name={i.icon}
                className="text-[20px] text-on-surface-variant"
              />
              <span className="min-w-0 flex-1 truncate text-[17px]">
                {i.name}
              </span>
              {i.right}
              <Button
                variant="tonal"
                size="sm"
                disabled={pending}
                onClick={() => start(() => void restore(i.id))}
              >
                {t("Pulihkan")}
              </Button>
            </li>
          ))}
        </ul>
      </Dialog>
    </section>
  );
}

/**
 * Rencana, laid out like Dompet: Budget / Goals / Tagihan as tabs on a list card on the left (press an item to pick it), the
 * picked one in full on the right. The tab lives only in ?tab= so links, notifications and the shell's + agree with it.
 */
export function RencanaView({
  budget,
  salaryProps,
  goals,
  bills,
  payments,
  wallets,
  allWallets,
  categories,
  today,
  payday,
  periodMonth,
}: {
  budget: BudgetData | null;
  salaryProps: SalaryProps;
  goals: GoalWithProgress[];
  bills: Bill[];
  payments: BillPayment[];
  /** active wallets */
  wallets: Wallet[];
  allWallets: Wallet[];
  categories: Category[];
  today: string;
  payday: number;
  periodMonth: string;
}) {
  const t = useT();
  const locale = useLocale();
  const tab = planTab(useSearchParams().get("tab"));
  const setTab = (v: PlanTab) => {
    const sp = new URLSearchParams(window.location.search);
    sp.set("tab", v);
    window.history.replaceState(null, "", `${window.location.pathname}?${sp}`);
  };
  const [pick, setPick] = useState<Partial<Record<PlanTab, string>>>({});
  const choose = (id: string) => setPick((p) => ({ ...p, [tab]: id }));
  const row = useOpenRow();

  // The add button turns the list card over into the form (desktop); `opens` gives every opening a fresh form.
  const [adding, setAdding] = useState(false);
  const [opens, setOpens] = useState(0);
  useEffect(() => {
    if (!adding) return;
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" &&
      !document.querySelector("dialog[open]") &&
      setAdding(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [adding]);

  const expense = categories.filter((c) => c.kind === "expense");
  const activeGoals = goals.filter((g) => !g.archived_at);
  const activeBills = bills
    .filter((b) => !b.archived_at)
    .sort((a, b) => a.next_due.localeCompare(b.next_due));
  const goal =
    activeGoals.find((g) => g.id === pick.goals) ?? activeGoals[0] ?? null;
  const bill =
    activeBills.find((b) => b.id === pick.tagihan) ?? activeBills[0] ?? null;
  const pos =
    budget?.pos.find((p) => p.group.id === pick.budget) ??
    budget?.pos[0] ??
    null;
  const detail = pos && budget ? budget.details[pos.group.id] : null;
  const walletName = (id: string) =>
    allWallets.find((w) => w.id === id)?.name ?? t("Diarsipkan");

  const tabs: { value: PlanTab; label: string }[] = [
    { value: "budget", label: t("Budget") },
    { value: "goals", label: t("Goals") },
    { value: "tagihan", label: t("Tagihan") },
  ];

  // The one add button of the tab (data-add): the card at the bottom of the list on desktop, the + in the tab bar on phones.
  const add =
    tab === "budget" ? (
      <SalaryButton {...salaryProps} variant="primary" add>
        <Icon name="add" className="text-[18px]" /> {t("Catat gaji")}
      </SalaryButton>
    ) : tab === "goals" ? (
      <GoalDialog
        wallets={wallets}
        payday={payday}
        periodMonth={periodMonth}
        variant="primary"
      >
        <Icon name="add" className="text-[18px]" /> {t("Buat goal")}
      </GoalDialog>
    ) : tab === "tagihan" ? (
      <BillDialog wallets={wallets} categories={expense} variant="primary">
        <Icon name="add" className="text-[18px]" /> {t("Tambah tagihan")}
      </BillDialog>
    ) : null;

  const addLabel =
    tab === "budget"
      ? t("Catat gaji")
      : tab === "goals"
        ? t("Buat goal")
        : t("Tambah tagihan");
  const done = () => setAdding(false);
  const back =
    opens === 0 ? null : tab === "budget" ? (
      <SalaryForm
        key={opens}
        external
        {...salaryProps}
        month={nextSalaryMonth(today, payday, salaryProps.periods)}
        onDone={done}
      />
    ) : tab === "goals" ? (
      <GoalForm
        key={opens}
        external
        wallets={wallets}
        payday={payday}
        periodMonth={periodMonth}
        onDone={done}
      />
    ) : tab === "tagihan" ? (
      <BillForm
        key={opens}
        external
        wallets={wallets}
        categories={expense}
        onDone={done}
      />
    ) : null;

  // Pos that went past their limit, warned about above the headline.
  const over = budget?.pos.filter((p) => p.level === "over") ?? [];
  const alert = over.length > 0 && (
    <div className="mb-3">
      <Alert
        summary={
          <>
            {t("{n} pos melewati batas", { n: over.length })} · <Money value={over.reduce((a, p) => a + p.used - p.limit, 0)} />
          </>
        }
      >
        {over.map((p) => (
          <p key={p.group.id}>
            {t("Pos {name} melewati batas sebesar", { name: p.group.name })} <Money value={p.used - p.limit} />
          </p>
        ))}
      </Alert>
    </div>
  );

  const summary = budget && (
    <div className="rounded-[16px] bg-inset p-4 md:hidden">
      {alert}
      <p className="text-[13px] font-semibold text-on-surface-variant">
        {budget.caption}
      </p>
      <Money
        value={budget.leftover}
        className={`block text-[clamp(2rem,1.5rem+2.5vw,2.75rem)] leading-tight font-bold tracking-[-0.03em] ${budget.leftover < 0 ? "text-negative" : ""}`}
      />
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [
            budget.topup ? t("Gaji + pemasukan") : t("Gaji"),
            <Money key="g" value={budget.salary + budget.topup} />,
          ],
          [t("Terpakai"), <Money key="t" value={budget.spent} />],
          budget.running
            ? [t("Aman per hari"), <Money key="a" value={budget.safePerDay} />]
            : [t("Periode"), t("Selesai")],
          budget.running
            ? [t("Hari tersisa"), t("{n} hari", { n: budget.daysLeft })]
            : [t("Ditabung"), <Money key="d" value={budget.saved} />],
        ].map(([k, v]) => (
          <div key={k as string} className="rounded-[12px] bg-card px-3 py-2">
            <dt className="text-[13px] text-on-surface-variant">{k}</dt>
            <dd className="text-[17px] font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {!budget.running && budget.leftover > 0 && (
        <Link
          href="/rencana?tab=goals"
          className="mt-3 flex items-center gap-2 rounded-[12px] bg-positive-container px-3 py-2.5 text-[15px] font-medium text-positive"
        >
          <Icon name="savings" className="text-[20px]" filled />
          <span className="flex-1">
            {t("Sisa")} <Money value={budget.leftover} /> —{" "}
            {t("pindahkan ke goal")}
          </span>
          <Icon name="chevron_right" className="text-[20px]" />
        </Link>
      )}
    </div>
  );

  const list =
    tab === "budget" ? (
      !budget ? (
        <EmptyState icon="pie_chart" title={t("Belum ada periode budget")}>
          <p className="text-[15px]">
            {t("Catat gaji untuk membagi uangmu ke pos.")}
          </p>
        </EmptyState>
      ) : (
        <>
          {summary}
          <PeriodPicker value={budget.month} options={budget.periodOptions} />
          <div className="-m-2 flex snap-x scroll-px-2 gap-2 overflow-x-auto p-2 md:grid md:min-h-0 md:flex-1 md:grid-cols-3 md:content-start md:overflow-x-visible md:overflow-y-auto [&>*]:shrink-0">
            {budget.pos.map((p) => (
              <PosTile
                key={p.group.id}
                on={p.group.id === pos?.group.id}
                label={p.group.name}
                icon={p.group.icon}
                level={p.level}
                onPick={() => choose(p.group.id)}
              />
            ))}
            {budget.unassigned > 0 && (
              <PosTile
                href="/pengaturan?tab=budget"
                label={t("Belum masuk pos")}
                icon="help"
              />
            )}
          </div>
        </>
      )
    ) : tab === "goals" ? (
      activeGoals.length === 0 ? (
        <EmptyState icon="flag" title={t("Buat goal pertama")}>
          <p className="text-[15px]">
            {t("Mis. Dana Darurat, liburan, atau DP rumah.")}
          </p>
        </EmptyState>
      ) : (
        <div className="-m-2 flex flex-col gap-2 p-2 md:min-h-0 md:flex-1 md:overflow-y-auto [&>*]:shrink-0">
          {activeGoals.map((g) => (
            <Pick
              key={g.id}
              on={g.id === goal?.id}
              label={g.name}
              onPick={() => choose(g.id)}
            >
              <span className="flex items-center gap-3 px-4 py-3">
                <Ring value={g.saved / g.target} size={44}>
                  <Icon
                    name={g.icon}
                    className="text-[18px] text-primary"
                    filled
                  />
                </Ring>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px]">{g.name}</span>
                  <span className="text-[13px] text-on-surface-variant tabular-nums">
                    <Money value={g.saved} /> / <Money value={g.target} />
                  </span>
                </span>
              </span>
            </Pick>
          ))}
        </div>
      )
    ) : activeBills.length === 0 ? (
      <EmptyState icon="receipt_long" title={t("Belum ada tagihan rutin")}>
        <p className="text-[15px]">
          {t("Catat pengeluaran berulang seperti Netflix, kost, atau listrik.")}
        </p>
      </EmptyState>
    ) : (
      <div className="-m-2 flex flex-col gap-2 p-2 md:min-h-0 md:flex-1 md:overflow-y-auto [&>*]:shrink-0">
        {activeBills.map((b) => {
          const s = dueStatus(b, today);
          return (
            <Pick
              key={b.id}
              on={b.id === bill?.id}
              label={b.name}
              onPick={() => choose(b.id)}
            >
              <span className="flex items-center gap-3 px-4 py-3">
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] ${s.kind === "late" ? "bg-negative-container text-negative" : "bg-card text-primary"}`}
                >
                  <Icon name={b.icon} className="text-[20px]" filled />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px]">{b.name}</span>
                  <span
                    className={`text-[13px] ${s.kind === "late" ? "font-semibold text-negative" : "text-on-surface-variant"}`}
                  >
                    {s.kind === "later"
                      ? shortDate(b.next_due, locale)
                      : dueLabel(s)}
                  </span>
                </span>
                <Money value={b.amount} className="text-[15px] font-semibold" />
              </span>
            </Pick>
          );
        })}
      </div>
    );

  const archivedGoals = goals.filter((g) => g.archived_at);
  const archivedBills = bills.filter((b) => b.archived_at);

  return (
    // The frame (nav, profile) is in the layout: these containers fill its grid.
    <>
      <FlipPanel
        className="md:col-start-1 md:row-start-3 md:min-h-0"
        flipped={adding}
        title={addLabel}
        onClose={() => setAdding(false)}
        back={back}
        front={
          <>
            <div role="tablist" className="flex shrink-0 gap-1">
              {tabs.map((o) => (
                <motion.button
                  key={o.value}
                  type="button"
                  role="tab"
                  aria-selected={o.value === tab}
                  onClick={() => setTab(o.value)}
                  whileTap={{ scale: 0.96 }}
                  className="relative flex h-9 items-center rounded-full bg-inset px-4 text-[14px] font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                >
                  {/* one blue pill that slides to the picked tab */}
                  {o.value === tab && (
                    <motion.span
                      layoutId="rencana-tab"
                      transition={{ type: "spring", bounce: 0, duration: 0.35 }}
                      className="absolute inset-0 rounded-full bg-primary"
                    />
                  )}
                  <span
                    className={`relative transition-colors duration-200 ${o.value === tab ? "text-on-primary" : "text-on-surface"}`}
                  >
                    {o.label}
                  </span>
                </motion.button>
              ))}
            </div>
            {list}
          </>
        }
      />
      {/* phones: the + in the tab bar presses the hidden dialog button (data-add) */}
      <div className="sr-only md:hidden">{add}</div>
      <div className="hidden md:col-start-1 md:row-start-4 md:block">
        <motion.button
          // while the card is turned over this saves the form inside it (the form has no button of its own)
          {...(adding
            ? { type: "submit" as const, form: "plan-form" }
            : {
                type: "button" as const,
                onClick: () => {
                  setOpens((n) => n + 1);
                  setAdding(true);
                },
              })}
          whileTap={{ scale: 0.97 }}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-semibold text-on-primary"
        >
          {adding ? (
            t("Simpan")
          ) : (
            <>
              <Icon name="add" className="text-[18px]" /> {addLabel}
            </>
          )}
        </motion.button>
      </div>

      <div className="flex min-w-0 flex-col gap-4 md:col-start-2 md:row-span-4 md:row-start-1 md:min-h-0">
        <section className="flex flex-col gap-3 rounded-[24px] bg-card p-3 md:min-h-0 md:flex-1 md:p-4">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-2 py-1">
            <h2 className="text-[18px] font-semibold tracking-[-0.01em]">
              {tabs.find((o) => o.value === tab)!.label}
            </h2>
            {tab === "budget" && budget && (
              <div className="flex items-center gap-2">
                <SalaryButton
                  {...salaryProps}
                  month={budget.month}
                  variant="tonal"
                  size="sm"
                >
                  {t("Ubah gaji")}
                </SalaryButton>
                <DeleteSalaryButton
                  periodId={budget.periodId}
                  label={budget.monthLabel}
                />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 md:min-h-0 md:flex-1 md:overflow-y-auto [&>*]:shrink-0">
            {tab === "budget" &&
              (budget && pos && detail ? (
                <>
                  <div className="rounded-[16px] bg-inset p-4 max-md:hidden">
                    {alert}
                    <p className="text-[13px] font-semibold text-on-surface-variant">
                      {budget.caption}
                    </p>
                    <Money
                      value={budget.leftover}
                      className={`block text-[clamp(2rem,1.5rem+2.5vw,2.75rem)] leading-tight font-bold tracking-[-0.03em] ${budget.leftover < 0 ? "text-negative" : ""}`}
                    />
                    <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {[
                        [
                          budget.topup ? t("Gaji + pemasukan") : t("Gaji"),
                          <Money
                            key="g"
                            value={budget.salary + budget.topup}
                          />,
                        ],
                        [t("Terpakai"), <Money key="t" value={budget.spent} />],
                        budget.running
                          ? [
                              t("Aman per hari"),
                              <Money key="a" value={budget.safePerDay} />,
                            ]
                          : [t("Periode"), t("Selesai")],
                        budget.running
                          ? [
                              t("Hari tersisa"),
                              t("{n} hari", { n: budget.daysLeft }),
                            ]
                          : [
                              t("Ditabung"),
                              <Money key="d" value={budget.saved} />,
                            ],
                      ].map(([k, v]) => (
                        <div
                          key={k as string}
                          className="rounded-[12px] bg-card px-3 py-2"
                        >
                          <dt className="text-[13px] text-on-surface-variant">
                            {k}
                          </dt>
                          <dd className="text-[17px] font-semibold tabular-nums">
                            {v}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {!budget.running && budget.leftover > 0 && (
                      <Link
                        href="/rencana?tab=goals"
                        className="mt-3 flex items-center gap-2 rounded-[12px] bg-positive-container px-3 py-2.5 text-[15px] font-medium text-positive"
                      >
                        <Icon name="savings" className="text-[20px]" filled />
                        <span className="flex-1">
                          {t("Sisa")} <Money value={budget.leftover} /> —{" "}
                          {t("pindahkan ke goal")}
                        </span>
                        <Icon name="chevron_right" className="text-[20px]" />
                      </Link>
                    )}
                  </div>

                  <div className="overflow-hidden rounded-[16px] bg-inset">
                    <PosRow
                      p={pos}
                      note={
                        pos.group.is_savings && budget.goalNeed > 0
                          ? t(
                              "Kebutuhan setoran goal {need} dari alokasi {limit}",
                              {
                                need: formatRupiah(budget.goalNeed),
                                limit: formatRupiah(pos.limit),
                              },
                            )
                          : undefined
                      }
                    />
                  </div>

                  {detail.breakdown.length > 0 && (
                    <div>
                      <h3 className="px-2 pb-2 text-[15px] font-semibold">
                        {t("Dipakai untuk")}
                      </h3>
                      <ul className="overflow-hidden rounded-[16px] bg-inset">
                        {detail.breakdown.map((c) => (
                          <li
                            key={c.name}
                            className="flex items-center gap-3 border-b border-outline px-4 py-2.5 last:border-0"
                          >
                            <span className="flex size-8 items-center justify-center rounded-[8px] bg-card text-on-surface-variant">
                              <Icon name={c.icon} className="text-[19px]" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[17px]">
                                {c.name}
                              </span>
                              <span className="text-[13px] text-on-surface-variant">
                                {t("{n} transaksi", { n: c.n })}
                              </span>
                            </span>
                            <span className="text-right">
                              <Money
                                value={c.total}
                                className="block text-[15px] font-semibold"
                              />
                              {pos.used > 0 && (
                                <span className="text-[12px] text-on-surface-variant tabular-nums">
                                  {Math.round((c.total / pos.used) * 100)}%
                                </span>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {detail.txs.length === 0 ? (
                    <p className="px-2 py-6 text-center text-[13px] text-on-surface-variant">
                      {t("Belum ada transaksi di pos ini")}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {groupTxs(
                        detail.txs.slice(0, RECENT),
                        "hari",
                        "desc",
                      ).map((g) => (
                        <div key={g.key} className="space-y-2">
                          <p className="px-2 pt-3 pb-1 text-[13px] text-on-surface-variant">
                            {dayHeader(g.key, locale)}
                          </p>
                          {g.items.map((x) => (
                            <TxCard
                              key={x.id}
                              tx={x}
                              walletName={walletName}
                              open={row.isOpen(x.id)}
                              onToggle={() => row.toggle(x.id)}
                              actions={
                                <TxActions
                                  tiles
                                  tx={x}
                                  allWallets={allWallets}
                                  categories={categories}
                                />
                              }
                            />
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <EmptyState
                  icon="pie_chart"
                  title={t("Catat gaji untuk mulai periode budget")}
                >
                  <p className="max-w-sm text-[15px]">
                    {t(
                      "Gaji dibagi otomatis ke pos seperti Makanan, Rumah & Kost, dan Tabungan. Persentasenya bisa diatur di Pengaturan.",
                    )}
                  </p>
                </EmptyState>
              ))}

            {tab === "goals" &&
              (goal ? (
                <GoalCard
                  goal={goal}
                  wallets={wallets}
                  allWallets={allWallets}
                  payday={payday}
                  periodMonth={periodMonth}
                  today={today}
                />
              ) : (
                <EmptyState icon="flag" title={t("Belum ada goal")} />
              ))}

            {tab === "tagihan" &&
              (bill ? (
                <BillDetail
                  key={bill.id}
                  bill={bill}
                  payments={payments}
                  wallets={wallets}
                  allWallets={allWallets}
                  categories={expense}
                  today={today}
                />
              ) : (
                <EmptyState
                  icon="receipt_long"
                  title={t("Belum ada tagihan")}
                />
              ))}
          </div>
        </section>

        {tab === "goals" && (
          <ArchivedBar
            title={t("Diarsipkan")}
            items={archivedGoals.map((g) => ({
              id: g.id,
              name: g.name,
              icon: g.icon,
              right: (
                <Money
                  value={g.saved}
                  className="text-[15px] text-on-surface-variant"
                />
              ),
            }))}
            restore={(id) => setGoalArchived(id, false)}
          />
        )}
        {tab === "tagihan" && (
          <ArchivedBar
            title={t("Diarsipkan")}
            items={archivedBills.map((b) => ({
              id: b.id,
              name: b.name,
              icon: b.icon,
            }))}
            restore={(id) => setBillArchived(id, false)}
          />
        )}
      </div>
    </>
  );
}
