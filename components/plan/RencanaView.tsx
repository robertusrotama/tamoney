"use client";

import { motion } from "motion/react";
import { CARD_COLORS } from "@/components/wallets/style";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { dayHeader } from "@/components/analytics/AnalyticsView";
import { BillDetail } from "@/components/bills/BillDetail";
import { BillDialog, BillForm } from "@/components/bills/BillForm";
import { PosHero, POS_TONES } from "@/components/plan/PosHero";
import {
  DeleteSalaryButton,
  nextSalaryMonth,
  SalaryButton,
  SalaryForm,
} from "@/components/budget/SalaryForm";
import { GoalCard, GoalPhotoCard } from "@/components/goals/GoalList";
import { GoalDialog, GoalForm } from "@/components/goals/GoalForm";
import { useLocale, useT } from "@/components/I18n";
import { TxActions } from "@/components/transactions/TxActions";
import { TxCard, useOpenRow } from "@/components/transactions/TxCard";
import { Button, IconButton } from "@/components/ui/Button";
import { Dialog, useDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FlipPanel } from "@/components/ui/FlipPanel";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { setBillArchived } from "@/lib/actions/bills";
import { setGoalArchived } from "@/lib/actions/goals";
import { dueLabel, dueStatus, monthTotal } from "@/lib/bills";
import type { PosUsage } from "@/lib/budget";
import { groupTxs } from "@/lib/drilldown";
import type { GoalTx, GoalWithProgress } from "@/lib/goals";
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

const shortDate = (d: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${d}T00:00:00Z`));
const RECENT = 40; // transactions listed under a pos

/** Each pos gets its own hue (by position, so it stays the same between visits); over the limit the water turns red. */
const POS_HUES = ["blue", "green", "orange", "purple", "pink", "teal", "indigo", "red"] as const;
const EASE = [0.22, 1, 0.36, 1] as const;

/** The period at a glance, small: what is left, what is safe per day, and used of salary. */
function BudgetSummary({ budget, actions }: { budget: BudgetData; actions: ReactNode }) {
  const t = useT();
  const router = useRouter();
  // periodOptions run newest first: the next index is the month before.
  const at = budget.periodOptions.findIndex((o) => o.value === budget.month);
  const go = (i: number) => router.push(`/rencana?tab=budget&periode=${budget.periodOptions[i].value}`);
  return (
    <div className="rounded-[16px] bg-inset px-4 py-3">
      <div className="flex items-center gap-1">
        <h3 className="shrink-0 pr-1 text-[17px] font-semibold whitespace-nowrap">{budget.monthLabel}</h3>
        <IconButton className="size-7!" aria-label={t("Bulan sebelumnya")} disabled={at < 0 || at >= budget.periodOptions.length - 1} onClick={() => go(at + 1)}>
          <Icon name="chevron_left" className="text-[18px]" />
        </IconButton>
        <IconButton className="size-7!" aria-label={t("Bulan berikutnya")} disabled={at <= 0} onClick={() => go(at - 1)}>
          <Icon name="chevron_right" className="text-[18px]" />
        </IconButton>
        <div className="ml-auto flex shrink-0 items-center gap-1">{actions}</div>
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-on-surface-variant">{t("Sisa")}</span>
        <Money
          value={budget.leftover}
          className={`text-[22px] leading-tight font-bold tracking-[-0.02em] ${budget.leftover < 0 ? "text-negative" : ""}`}
        />
      </div>
      <dl className="mt-2 space-y-1 text-[13px]">
        <div className="flex justify-between gap-3">
          <dt className="text-on-surface-variant">{t("Terpakai")}</dt>
          <dd className="font-medium tabular-nums">
            <Money value={budget.spent} /> <span className="text-on-surface-variant">/ <Money value={budget.salary + budget.topup} /></span>
          </dd>
        </div>
        {budget.running ? (
          <div className="flex justify-between gap-3">
            <dt className="text-on-surface-variant">{t("Aman per hari")}</dt>
            <dd className="font-medium tabular-nums">
              <Money value={budget.safePerDay} /> <span className="text-on-surface-variant">· {t("{n} hari", { n: budget.daysLeft })}</span>
            </dd>
          </div>
        ) : (
          <div className="flex justify-between gap-3">
            <dt className="text-on-surface-variant">{t("Ditabung")}</dt>
            <dd className="font-medium tabular-nums">
              <Money value={budget.saved} />
            </dd>
          </div>
        )}
      </dl>
      {!budget.running && budget.leftover > 0 && (
        <Link href="/rencana?tab=goals" className="mt-2 flex items-center gap-1.5 rounded-[10px] bg-positive-container px-3 py-2 text-[13px] font-medium text-positive">
          <span className="flex-1">{t("pindahkan ke goal")}</span>
          <Icon name="chevron_right" className="text-[16px]" />
        </Link>
      )}
    </div>
  );
}

/** Recurring bills at a glance (left column, matching BudgetSummary): remaining total this month and urgent count. */
function BillsSummary({ bills, today }: { bills: Bill[]; today: string }) {
  const t = useT();
  const monthCost = monthTotal(bills, today.slice(0, 7));
  const late = bills.filter((b) => dueStatus(b, today).kind === "late").length;
  const soon = bills.filter((b) => dueStatus(b, today).kind === "soon").length;

  return (
    <div className="shrink-0 rounded-[16px] bg-inset px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-on-surface-variant">{t("Tagihan bulan ini")}</span>
        <Money value={monthCost} className="text-[22px] leading-tight font-bold tracking-[-0.02em]" />
      </div>
      <dl className="mt-2 space-y-1 text-[13px]">
        <div className="flex justify-between gap-3">
          <dt className="text-on-surface-variant">{t("Tagihan aktif")}</dt>
          <dd className="font-medium tabular-nums">{t("{n} tagihan", { n: bills.length })}</dd>
        </div>
        {(late > 0 || soon > 0) && (
          <div className="flex justify-between gap-3">
            <dt className="text-on-surface-variant">{t("Perlu perhatian")}</dt>
            <dd className="flex items-center gap-2 font-medium tabular-nums">
              {late > 0 && <span className="text-negative">{t("{n} terlambat", { n: late })}</span>}
              {soon > 0 && <span className="text-warning">{t("{n} segera", { n: soon })}</span>}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}

/**
 * A budget pos as a small chip in its own color: logo, name, percent. The chip is a bar of water that fills left to right
 * to the share of the limit used (eases in once, then follows the number). Over the limit it is full and red.
 */
function PosChip({
  on = false,
  label,
  icon,
  level,
  pct,
  hue = 0,
  onPick,
  href,
}: {
  on?: boolean;
  label: string;
  icon: string;
  level?: PosUsage["level"];
  /** share of the pos limit used, in percent */
  pct?: number;
  /** index into POS_HUES */
  hue?: number;
  onPick?: () => void;
  href?: string;
}) {
  const [from, to] = CARD_COLORS[POS_HUES[hue % POS_HUES.length]];
  const fill = Math.min(100, pct ?? 0);
  // Like the pills in Catat: pastel with a deep text, the picked one solid with white text.
  const style = level
    ? on
      ? { background: to, color: "#fff" }
      : { background: `color-mix(in srgb, ${from} 14%, var(--c-card))`, color: to }
    : undefined;
  const water = on ? "rgb(255 255 255 / 0.28)" : `color-mix(in srgb, ${level === "over" ? "#ff453a" : from} 34%, transparent)`;
  const cls = `relative isolate flex h-9 shrink-0 snap-start items-center gap-1.5 overflow-hidden rounded-full px-4 text-[15px] font-semibold whitespace-nowrap outline-none max-md:h-11 max-md:w-16 max-md:justify-center max-md:px-0 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card ${level ? "" : "bg-primary-container text-primary"}`;
  const body = (
    <>
      {level && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 -z-10 rounded-r-full"
          style={{ background: water }}
          initial={{ width: "0%" }}
          animate={{ width: `${fill}%` }}
          transition={{ duration: 0.9, ease: EASE }}
        />
      )}
      <Icon name={icon} className="text-[17px] max-md:text-[22px]" filled />
      <span className="max-md:hidden">{label}</span>
      {level && pct !== undefined && (
        <span className="flex items-center gap-0.5 text-[12px] font-medium tabular-nums opacity-80 max-md:hidden">
          {level === "over" && <Icon name="warning" className="text-[12px]" filled />}
          {pct}%
        </span>
      )}
    </>
  );
  return href ? (
    <Link href={href} aria-label={label} className={cls}>
      {body}
    </Link>
  ) : (
    <motion.button
      type="button"
      onClick={onPick}
      aria-pressed={on}
      aria-label={label}
      whileTap={{ scale: 0.94 }}
      data-cursor="block"
      className={`${cls} hover:brightness-95 dark:hover:brightness-125`}
      style={style}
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
  goalTxs = [],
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
  goalTxs?: GoalTx[];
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
  const [mobileGoalId, setMobileGoalId] = useState<string | null>(null);
  const [mobileBillId, setMobileBillId] = useState<string | null>(null);
  const choose = (id: string) => setPick((p) => ({ ...p, [tab]: id }));
  const openGoal = (id: string) => {
    choose(id);
    if (!window.matchMedia("(min-width: 48rem)").matches) setMobileGoalId(id);
  };
  const openBill = (id: string) => {
    choose(id);
    if (!window.matchMedia("(min-width: 48rem)").matches) setMobileBillId(id);
  };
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
  const mobileGoal = mobileGoalId ? activeGoals.find((g) => g.id === mobileGoalId) ?? null : null;
  const bill =
    activeBills.find((b) => b.id === pick.tagihan) ?? activeBills[0] ?? null;
  const mobileBill = mobileBillId ? activeBills.find((b) => b.id === mobileBillId) ?? null : null;
  const pos =
    budget?.pos.find((p) => p.group.id === pick.budget) ??
    budget?.pos[0] ??
    null;
  const detail = pos && budget ? budget.details[pos.group.id] : null;
  const posTone = POS_TONES[Math.max(0, budget?.pos.findIndex((x) => x.group.id === pos?.group.id) ?? 0) % POS_TONES.length];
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
  // Desktop turns the list card over into the form; on phones the hidden dialog button (data-add) opens it.
  const startAdd = () => {
    if (window.matchMedia("(min-width: 48rem)").matches) {
      setOpens((n) => n + 1);
      setAdding(true);
    } else document.querySelector<HTMLElement>("[data-add]")?.click();
  };
  const addAction = (
    <Button size="sm" onClick={startAdd} className="mt-3">
      <Icon name="add" className="text-[18px]" /> {addLabel}
    </Button>
  );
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

  const summary = budget && (
    <BudgetSummary
            budget={budget}
            actions={
              <>
                <SalaryButton {...salaryProps} month={budget.month} variant="icon" label={t("Ubah gaji")}>
                  <Icon name="edit" className="text-[20px]" />
                </SalaryButton>
                <DeleteSalaryButton periodId={budget.periodId} label={budget.monthLabel} />
              </>
            }
          />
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
          {/* phones: logos only, one row you slide sideways (the water fills each one left to right); desktop: pills that wrap */}
          <div className="-m-1 flex snap-x scroll-px-1 content-start gap-2 overflow-x-auto p-1 pr-8 [mask-image:linear-gradient(to_right,black_calc(100%-32px),transparent)] md:min-h-0 md:flex-1 md:snap-none md:flex-wrap md:overflow-x-visible md:overflow-y-auto md:pr-1 md:[mask-image:none]">
            {budget.pos.map((p, i) => (
              <PosChip
                key={p.group.id}
                hue={i}
                on={p.group.id === pos?.group.id}
                label={p.group.name}
                icon={p.group.icon}
                level={p.level}
                pct={p.pct}
                onPick={() => choose(p.group.id)}
              />
            ))}
            {budget.unassigned > 0 && (
              <PosChip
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
        <div className="-m-2 grid grid-cols-2 content-start items-start gap-3 p-2 pb-12 md:min-h-0 md:flex-1 md:overflow-y-auto">
          {activeGoals.map((g) => (
            <div key={g.id} className="shrink-0 even:translate-y-10">
              <GoalPhotoCard
                goal={g}
                active={g.id === goal?.id}
                onPick={() => openGoal(g.id)}
              />
            </div>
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
      <>
        <BillsSummary bills={activeBills} today={today} />
        <div className="-m-2 grid grid-cols-2 content-start gap-2.5 p-2 md:min-h-0 md:flex-1 md:overflow-y-auto">
          {activeBills.map((b) => {
            const s = dueStatus(b, today);
            const active = b.id === bill?.id;
            return (
              <motion.button
                key={b.id}
                type="button"
                onClick={() => openBill(b.id)}
                aria-pressed={active}
                aria-label={b.name}
                whileTap={{ scale: 0.97 }}
                transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                data-cursor="block"
                className={`flex min-h-[126px] flex-col justify-between rounded-[20px] p-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  active
                    ? "bg-inset md:bg-primary-container md:ring-2 md:ring-primary/30"
                    : "bg-inset hover:brightness-95 dark:hover:brightness-125"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  {b.logo_url ? (
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-white p-1.5 shadow-xs">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={b.logo_url} alt="" className="size-full object-contain" />
                    </span>
                  ) : (
                    <span
                      className={`flex size-9 shrink-0 items-center justify-center rounded-[12px] ${
                        s.kind === "late"
                          ? "bg-negative-container text-negative"
                          : s.kind === "soon"
                            ? "bg-warning-container text-warning"
                            : "bg-card text-primary"
                      }`}
                    >
                      <Icon name={b.icon} className="text-[19px]" filled />
                    </span>
                  )}
                  {b.auto_debit && (
                    <span className="rounded-full bg-card px-2 py-0.5 text-[11px] font-semibold text-primary">
                      {t("Auto")}
                    </span>
                  )}
                </div>
                <div className="mt-3 min-w-0">
                  <p className="truncate text-[15px] font-semibold">{b.name}</p>
                  <p
                    className={`mt-0.5 truncate text-[12px] ${
                      s.kind === "late"
                        ? "font-semibold text-negative"
                        : s.kind === "soon"
                          ? "font-semibold text-warning"
                          : "text-on-surface-variant"
                    }`}
                  >
                    {s.kind === "later" ? shortDate(b.next_due, locale) : dueLabel(s, t)}
                  </p>
                  <Money value={b.amount} className="mt-1 block text-[15px] font-bold" />
                </div>
              </motion.button>
            );
          })}
        </div>
      </>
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
                  className="relative flex h-9 items-center rounded-full bg-inset px-4 text-[14px] font-medium hover:brightness-95 dark:hover:brightness-125 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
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
          // Two separate buttons, not one that changes type: the click that opens the form must not become a submit of it
          // (React re-renders inside the click, and the browser would then submit the just-opened, prefilled form: it saved at once).
          key={adding ? "save" : "add"}
          // while the card is turned over this saves the form inside it (the form has no button of its own)
          {...(adding
            ? { type: "submit" as const, form: "plan-form" }
            : {
                type: "button" as const,
                onClick: (e: React.MouseEvent) => {
                  e.preventDefault();
                  setOpens((n) => n + 1);
                  setAdding(true);
                },
              })}
          whileTap={{ scale: 0.97 }}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-semibold text-on-primary hover:brightness-110"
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
        <section
          className={`flex flex-col overflow-hidden rounded-[24px] bg-card md:min-h-0 md:flex-1 ${
            (tab === "goals" && goal) || (tab === "tagihan" && bill) ? "" : "gap-3 p-3 md:p-4"
          } ${tab === "goals" || tab === "tagihan" ? "max-md:hidden" : ""}`}
        >
          {!((tab === "goals" && goal) || (tab === "tagihan" && bill)) && (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-2 py-1">
              <h2 className="text-[18px] font-semibold tracking-[-0.01em]">
                {tabs.find((o) => o.value === tab)!.label}
              </h2>
            </div>
          )}

          <div className="flex flex-col gap-3 md:min-h-0 md:flex-1 md:overflow-y-auto [&>*]:shrink-0">
            {tab === "budget" &&
              (budget && pos && detail ? (
                <>

                  <PosHero
                    p={pos}
                    hue={Math.max(0, budget.pos.findIndex((x) => x.group.id === pos.group.id))}
                    note={
                      pos.group.is_savings && budget.goalNeed > 0
                        ? t("Kebutuhan setoran goal {need} dari alokasi {limit}", {
                            need: formatRupiah(budget.goalNeed),
                            limit: formatRupiah(pos.limit),
                          })
                        : undefined
                    }
                  />

                  {detail.breakdown.length > 0 && (
                    <div>
                      <h3 className="px-2 pb-2 text-[15px] font-semibold">
                        {t("Dipakai untuk")}
                      </h3>
                      <ul className="overflow-hidden rounded-[20px] bg-inset">
                        {detail.breakdown.map((c) => (
                          <li
                            key={c.name}
                            className="flex items-center gap-3 border-b border-outline px-4 py-2.5 last:border-0"
                          >
                            <span
                              className="flex size-9 shrink-0 items-center justify-center rounded-[12px]"
                              style={{ backgroundColor: `color-mix(in srgb, ${posTone[0]} 16%, var(--c-card))`, color: posTone[0] }}
                            >
                              <Icon name={c.icon} className="text-[19px]" filled />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[17px]">
                                {c.name}
                              </span>
                              <span className="text-[13px] text-on-surface-variant">
                                {t("{n} transaksi", { n: c.n })}
                              </span>
                              {pos.used > 0 && (
                                <span aria-hidden className="mt-1.5 block h-1 overflow-hidden rounded-full bg-on-surface/10">
                                  <motion.span
                                    className="block h-full rounded-full"
                                    style={{ originX: 0, backgroundColor: posTone[0] }}
                                    initial={{ scaleX: 0 }}
                                    animate={{ scaleX: Math.min(1, c.total / pos.used) }}
                                    transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                                  />
                                </span>
                              )}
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

                  <div>
                    <h3 className="px-2 pb-2 text-[15px] font-semibold">
                      {t("Transaksi")}
                    </h3>
                    {detail.txs.length === 0 ? (
                      <p className="rounded-[16px] bg-inset px-4 py-6 text-center text-[13px] text-on-surface-variant">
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
                  </div>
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
                  {addAction}
                </EmptyState>
              ))}

            {tab === "goals" &&
              (goal ? (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  goalTxs={goalTxs}
                  wallets={wallets}
                  allWallets={allWallets}
                  payday={payday}
                  periodMonth={periodMonth}
                  today={today}
                />
              ) : (
                <EmptyState icon="flag" title={t("Belum ada goal")}>
                  <p className="max-w-sm text-[15px]">{t("Mis. Dana Darurat, liburan, atau DP rumah.")}</p>
                  {addAction}
                </EmptyState>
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
                <EmptyState icon="receipt_long" title={t("Belum ada tagihan")}>
                  <p className="max-w-sm text-[15px]">{t("Catat pengeluaran berulang seperti Netflix, kost, atau listrik.")}</p>
                  {addAction}
                </EmptyState>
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

      {/* Phones: tapping a goal card slides open a full-screen detail page with full-bleed photo header + floating back button */}
      <Dialog
        open={tab === "goals" && !!mobileGoal}
        onClose={() => setMobileGoalId(null)}
        title={mobileGoal?.name ?? ""}
        fullMobile
        bareMobile
      >
        {mobileGoal && (
          <GoalCard
            key={mobileGoal.id}
            goal={mobileGoal}
            goalTxs={goalTxs}
            wallets={wallets}
            allWallets={allWallets}
            payday={payday}
            periodMonth={periodMonth}
            today={today}
            onBack={() => setMobileGoalId(null)}
          />
        )}
      </Dialog>

      {/* Phones: tapping a bill tile slides open a full-screen detail page matching Goals */}
      <Dialog
        open={tab === "tagihan" && !!mobileBill}
        onClose={() => setMobileBillId(null)}
        title={mobileBill?.name ?? ""}
        fullMobile
        bareMobile
      >
        {mobileBill && (
          <BillDetail
            key={mobileBill.id}
            bill={mobileBill}
            payments={payments}
            wallets={wallets}
            allWallets={allWallets}
            categories={expense}
            today={today}
            onBack={() => setMobileBillId(null)}
          />
        )}
      </Dialog>
    </>
  );
}
