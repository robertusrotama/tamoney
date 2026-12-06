"use client";

import gsap from "gsap";
import { motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { dayHeader } from "@/components/analytics/AnalyticsView";
import { BillDetail } from "@/components/bills/BillDetail";
import { BillDialog, BillForm } from "@/components/bills/BillForm";
import { BudgetOverview } from "@/components/plan/BudgetOverview";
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
import { TxCard } from "@/components/transactions/TxCard";
import { useTxReceipt } from "@/components/transactions/TxReceipt";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { FlipPanel } from "@/components/ui/FlipPanel";
import { Icon } from "@/components/ui/Icon";
import { MobileTabs } from "@/components/ui/MobileTabs";
import { Money } from "@/components/ui/Money";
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

/** Recurring bills at a glance (left column): remaining total this month and urgent count. */
function BillsSummary({ bills, today }: { bills: Bill[]; today: string }) {
  const t = useT();
  const monthCost = monthTotal(bills, today.slice(0, 7));
  const late = bills.filter((b) => dueStatus(b, today).kind === "late").length;
  const soon = bills.filter((b) => dueStatus(b, today).kind === "soon").length;

  return (
    <div className="shrink-0 rounded-[16px] bg-inset px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-on-surface-variant">{t("Tagihan bulan ini")}</span>
        <Money value={monthCost} className="font-display text-[22px] leading-tight" />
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
  const [pick, setPick] = useState<Partial<Record<PlanTab, string>>>({});
  const [mobileGoalId, setMobileGoalId] = useState<string | null>(null);
  const [mobileBillId, setMobileBillId] = useState<string | null>(null);
  const mobileFrontRef = useRef<HTMLDivElement>(null);
  const desktopPanelRef = useRef<HTMLDivElement>(null);
  const prevHeightRef = useRef<number | null>(null);
  const pendingSnapRef = useRef<HTMLElement | null>(null);

  const captureMobileTransition = () => {
    const el = mobileFrontRef.current;
    if (!el || window.matchMedia("(min-width: 48rem)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    prevHeightRef.current = el.offsetHeight;
    pendingSnapRef.current?.remove();
    const snap = el.cloneNode(true) as HTMLElement;
    snap.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    snap.setAttribute("aria-hidden", "true");
    snap.style.position = "absolute";
    snap.style.inset = "0";
    snap.style.height = `${el.offsetHeight}px`;
    snap.style.margin = "0";
    snap.style.zIndex = "20";
    snap.style.pointerEvents = "none";
    snap.style.background = "var(--c-card)";
    snap.style.borderRadius = "24px";
    snap.style.overflow = "hidden";
    snap.style.transform = "none";
    pendingSnapRef.current = snap;
  };

  const setTab = (v: PlanTab) => {
    if (v === tab && !mobileGoalId && !mobileBillId) return;
    captureMobileTransition();
    setMobileGoalId(null);
    setMobileBillId(null);
    const sp = new URLSearchParams(window.location.search);
    sp.set("tab", v);
    window.history.replaceState(null, "", `${window.location.pathname}?${sp}`);
  };
  const choose = (id: string) => setPick((p) => ({ ...p, [tab]: id }));
  const openGoal = (id: string) => {
    choose(id);
    if (!window.matchMedia("(min-width: 48rem)").matches) {
      captureMobileTransition();
      setMobileGoalId(id);
    }
  };
  const openBill = (id: string) => {
    choose(id);
    if (!window.matchMedia("(min-width: 48rem)").matches) {
      captureMobileTransition();
      setMobileBillId(id);
    }
  };
  const closeMobileDetail = () => {
    captureMobileTransition();
    setMobileGoalId(null);
    setMobileBillId(null);
  };
  const receipt = useTxReceipt(allWallets, categories);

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
  const defaultPos =
    budget?.pos.reduce<PosUsage | null>((best, p) => (!best || p.used > best.used ? p : best), null) ?? null;
  const pos =
    budget?.pos.find((p) => p.group.id === pick.budget) ?? defaultPos;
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

  const list =
    tab === "budget" ? (
      !budget ? (
        <EmptyState icon="pie_chart" title={t("Belum ada periode budget")}>
          <p className="text-[15px]">
            {t("Catat gaji untuk membagi uangmu ke pos.")}
          </p>
        </EmptyState>
      ) : (
        <BudgetOverview
          budget={budget}
          activePosId={pos?.group.id ?? null}
          onPick={choose}
          actions={
            <>
              <SalaryButton {...salaryProps} month={budget.month} variant="icon" label={t("Ubah gaji")}>
                <Icon name="edit" className="text-[20px]" />
              </SalaryButton>
              <DeleteSalaryButton periodId={budget.periodId} label={budget.monthLabel} />
            </>
          }
        />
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
                    className={`mt-0.5 truncate text-[12px] tabular-nums ${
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

  const showingMobileDetail = (tab === "goals" && !!mobileGoal) || (tab === "tagihan" && !!mobileBill);
  const mobileKey = tab === "goals" && mobileGoal ? `goal-${mobileGoal.id}` : tab === "tagihan" && mobileBill ? `bill-${mobileBill.id}` : `list-${tab}`;
  const desktopKey = tab === "budget" ? `budget-${pos?.group.id ?? "empty"}` : tab === "goals" ? `goals-${goal?.id ?? "empty"}` : `tagihan-${bill?.id ?? "empty"}`;

  const prevMobileKeyRef = useRef(mobileKey);
  const prevDesktopKeyRef = useRef(desktopKey);

  // Silky GSAP container height + layered hero/sheet transition on phones (list <-> detail and tab switch).
  useLayoutEffect(() => {
    const prevKey = prevMobileKeyRef.current;
    prevMobileKeyRef.current = mobileKey;
    const snap = pendingSnapRef.current;
    pendingSnapRef.current = null;
    const prevH = prevHeightRef.current;
    prevHeightRef.current = null;

    if (prevKey === mobileKey) {
      snap?.remove();
      return;
    }
    const el = mobileFrontRef.current;
    if (!el || window.matchMedia("(min-width: 48rem)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      snap?.remove();
      return;
    }

    el.style.height = "auto";
    const nextH = el.scrollHeight;
    if (snap) el.appendChild(snap);

    const ctx = gsap.context(() => {
      if (prevH && Math.abs(prevH - nextH) > 2) {
        gsap.fromTo(el, { height: prevH, overflow: "hidden" }, { height: nextH, duration: 0.48, ease: "power3.inOut", clearProps: "height,overflow" });
      }
      if (snap) {
        gsap.to(snap, {
          opacity: 0,
          scale: showingMobileDetail ? 0.97 : 1.015,
          y: showingMobileDetail ? -8 : 10,
          duration: 0.28,
          ease: "power2.out",
          onComplete: () => snap.remove(),
        });
      }
      if (showingMobileDetail) {
        const hero = el.querySelector<HTMLElement>("[data-detail-hero]");
        const sheet = el.querySelector<HTMLElement>("[data-detail-sheet]");
        if (hero) {
          gsap.fromTo(hero, { opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1, duration: 0.52, ease: "power3.out", clearProps: "transform,opacity" });
        }
        if (sheet) {
          gsap.fromTo(sheet, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.5, delay: 0.04, ease: "power3.out", clearProps: "transform,opacity" });
        }
        if (el.getBoundingClientRect().top < 12) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } else {
        const panel = el.querySelector<HTMLElement>("[data-mobile-panel]");
        if (panel) {
          gsap.fromTo(panel, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.42, delay: 0.04, ease: "power3.out", clearProps: "transform,opacity" });
        }
      }
    }, mobileFrontRef);

    return () => {
      ctx.revert();
      snap?.remove();
    };
  }, [mobileKey, showingMobileDetail]);

  // Smooth GSAP entrance on desktop right-column selection & tab changes.
  useLayoutEffect(() => {
    const prevKey = prevDesktopKeyRef.current;
    prevDesktopKeyRef.current = desktopKey;
    if (prevKey === desktopKey) return;
    const root = desktopPanelRef.current;
    if (!root || window.matchMedia("(max-width: 767px)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      const hero = root.querySelector<HTMLElement>("[data-detail-hero]");
      const sheet = root.querySelector<HTMLElement>("[data-detail-sheet]");
      if (hero && sheet) {
        gsap.fromTo(hero, { opacity: 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: 0.44, ease: "power3.out", clearProps: "transform,opacity" });
        gsap.fromTo(sheet, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.44, delay: 0.04, ease: "power3.out", clearProps: "transform,opacity" });
      } else {
        gsap.fromTo(root, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.36, ease: "power3.out", clearProps: "transform,opacity" });
      }
    }, desktopPanelRef);

    return () => ctx.revert();
  }, [desktopKey]);

  return (
    // The frame (nav, profile) is in the layout: these containers fill its grid.
    <>
      <MobileTabs value={tab} onChange={setTab} options={tabs} layoutId="rencana-mobile-tab" />
      <FlipPanel
        className="scroll-mt-4 md:col-start-1 md:row-start-2 md:min-h-0"
        frontRef={mobileFrontRef}
        flipped={adding}
        flushMobile={showingMobileDetail}
        title={addLabel}
        onClose={() => setAdding(false)}
        back={back}
        front={
          tab === "goals" && mobileGoal ? (
            <div key={mobileKey} className="md:hidden">
              <GoalCard
                goal={mobileGoal}
                goalTxs={goalTxs}
                wallets={wallets}
                allWallets={allWallets}
                payday={payday}
                periodMonth={periodMonth}
                today={today}
                onBack={closeMobileDetail}
              />
            </div>
          ) : tab === "tagihan" && mobileBill ? (
            <div key={mobileKey} className="md:hidden">
              <BillDetail
                bill={mobileBill}
                payments={payments}
                wallets={wallets}
                allWallets={allWallets}
                categories={expense}
                today={today}
                onBack={closeMobileDetail}
              />
            </div>
          ) : (
            <div key={mobileKey} data-mobile-panel className="flex min-h-0 flex-1 flex-col gap-5">
              {list}
            </div>
          )
        }
      />
      {/* phones: the + in the tab bar presses the hidden dialog button (data-add) */}
      <div className="sr-only md:hidden">{add}</div>
      <div className="hidden md:col-start-1 md:row-start-3 md:block">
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

      <div className="flex min-w-0 flex-col gap-4 md:col-start-2 md:row-span-3 md:row-start-1 md:min-h-0">
        <section
          className={`flex flex-col overflow-hidden rounded-[24px] bg-card md:min-h-0 md:flex-1 ${
            (tab === "goals" && goal) || (tab === "tagihan" && bill) ? "" : "gap-3 p-3 md:p-4"
          } ${tab === "goals" || tab === "tagihan" ? "max-md:hidden" : ""}`}
        >
          {!((tab === "goals" && goal) || (tab === "tagihan" && bill)) && (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-2 py-1">
              <h2 className="font-display text-[18px] leading-tight">
                {tabs.find((o) => o.value === tab)!.label}
              </h2>
            </div>
          )}

          <div className="flex flex-col gap-3 md:min-h-0 md:flex-1 md:overflow-y-auto [&>*]:shrink-0">
            <div ref={desktopPanelRef} key={desktopKey} className="flex flex-col gap-3">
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
                            <p className="px-2 pt-3 pb-1 text-[13px] text-on-surface-variant tabular-nums">
                              {dayHeader(g.key, locale)}
                            </p>
                            {g.items.map((x) => (
                              <TxCard
                                key={x.id}
                                tx={x}
                                walletName={walletName}
                                onOpen={() => receipt.open(x)}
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
          </div>
        </section>
      </div>
      {receipt.node}
    </>
  );
}
