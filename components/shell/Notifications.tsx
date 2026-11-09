"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { PayBillButton } from "@/components/bills/PayBill";
import { GoalMoneyButton } from "@/components/goals/GoalMoney";
import { IconButton } from "@/components/ui/Button";
import { useT } from "@/components/I18n";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { dismissNotices } from "@/lib/actions/notifications";
import { Icon } from "@/components/ui/Icon";
import { HeaderPanel } from "./HeaderPanel";
import type { GoalWithProgress } from "@/lib/goals";
import type { Notice, NoticeKind } from "@/lib/notifications";
import type { OwedItem } from "@/lib/planning";
import type { Bill, Wallet } from "@/lib/types";
import { SettleOwedButton } from "@/components/transactions/SettleOwed";

const LOOK: Record<NoticeKind, { icon: string; tile: string }> = {
  owed: { icon: "group", tile: "bg-warning-container text-warning" },
  "bill-late": { icon: "error", tile: "bg-negative-container text-negative" },
  "bill-soon": { icon: "receipt_long", tile: "bg-warning-container text-warning" },
  salary: { icon: "payments", tile: "bg-primary-container text-primary" },
  "budget-over": { icon: "pie_chart", tile: "bg-negative-container text-negative" },
  "budget-warn": { icon: "pie_chart", tile: "bg-warning-container text-warning" },
  "goal-behind": { icon: "flag", tile: "bg-warning-container text-warning" },
  "goal-deposit": { icon: "savings", tile: "bg-primary-container text-primary" },
  "goal-done": { icon: "celebration", tile: "bg-positive-container text-positive" },
};

export type Props = { notices: Notice[]; bills: Bill[]; goals: GoalWithProgress[]; wallets: Wallet[]; owed: OwedItem[] };

function List({ notices, bills, goals, wallets, owed, onNavigate, onDismiss }: Props & { onNavigate: () => void; onDismiss: (id: string) => void }) {
  const t = useT();
  if (!notices.length)
    return (
      <div className="flex flex-col items-center gap-1 px-6 py-10 text-center text-on-surface-variant">
        <Icon name="notifications_off" className="text-[36px] opacity-60" />
        <p className="text-[15px] font-semibold text-on-surface">{t("Semua beres")}</p>
        <p className="text-[13px]">{t("Tidak ada yang perlu ditindak")}</p>
      </div>
    );
  return (
    <ul className="divide-y divide-outline">
      {notices.map((n) => {
        const bill = n.billId ? bills.find((b) => b.id === n.billId) : undefined;
        const debt = n.owedId ? owed.find((o) => o.id === n.owedId) : undefined;
        const goal = n.kind === "goal-deposit" || n.kind === "goal-behind" ? goals.find((g) => g.id === n.goalId) : undefined;
        return (
          <li key={n.id} className="flex items-center gap-3 px-3 py-2.5">
            <IconButton aria-label={t("Hapus notifikasi: {x}", { x: n.title })} onClick={() => onDismiss(n.id)} className="size-8">
              <Icon name="close" className="text-[16px]" />
            </IconButton>
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] ${LOOK[n.kind].tile}`}>
              <Icon name={LOOK[n.kind].icon} className="text-[19px]" filled />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold">{n.title}</p>
              <p className="truncate text-[13px] text-on-surface-variant">{n.body}</p>
            </div>
            {debt ? (
              <SettleOwedButton owed={debt} wallets={wallets} />
            ) : bill ? (
              <PayBillButton bill={bill} wallets={wallets} />
            ) : goal && goal.need > goal.depositedThisPeriod ? (
              <GoalMoneyButton goal={goal} wallets={wallets} mode="setor" />
            ) : (
              <Link
                href={n.href}
                onClick={onNavigate}
                aria-label={t("Buka: {x}", { x: n.title })}
                className="flex size-9 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-dim"
              >
                <Icon name="chevron_right" className="text-[20px]" />
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Dismissable notices: what is still showing, how many, and the dismiss action (persisted in the background). */
export function useNotices(notices: Notice[]) {
  const [gone, setGone] = useState<string[]>([]);
  const [, start] = useTransition();
  const visible = notices.filter((n) => !gone.includes(n.id));
  const dismiss = (ids: string[]) => {
    setGone((g) => [...g, ...ids]);
    start(() => void dismissNotices(ids));
  };
  return { visible, count: visible.length, dismiss };
}

/** The bell with its red count; the caller owns what a press does. */
export function BellButton({ count, open, onClick }: { count: number; open: boolean; onClick: () => void }) {
  const t = useT();
  return (
    <IconButton aria-label={count ? t("Notifikasi, {n} perlu ditindak", { n: count }) : t("Notifikasi")} aria-expanded={open} onClick={onClick} className="relative">
      <Icon name="notifications" className="text-[20px]" filled={open} />
      <AnimatePresence>
        {count > 0 && (
          <motion.span
            key={count}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-negative px-1 text-[11px] font-bold text-white tabular-nums"
          >
            {count > 9 ? "9+" : count}
          </motion.span>
        )}
      </AnimatePresence>
    </IconButton>
  );
}

/** The notice list plus "Hapus semua"; shared by the header popup and the profile card's accordion. */
export function NoticePanel({ visible, dismiss, onNavigate, ...rest }: Props & { notices: Notice[]; visible: Notice[]; dismiss: (ids: string[]) => void; onNavigate: () => void }) {
  const t = useT();
  return (
    <>
      <List {...rest} notices={visible} onNavigate={onNavigate} onDismiss={(id) => dismiss([id])} />
      {visible.length > 0 && (
        <div className="flex justify-end px-3 pt-1 pb-2">
          <Button variant="ghost" size="sm" onClick={() => dismiss(visible.map((n) => n.id))}>
            {t("Hapus semua")}
          </Button>
        </div>
      )}
    </>
  );
}

/** Bell with a count; opens the shared header panel (pages without a profile card). */
export function Notifications({ notices, ...rest }: Props) {
  const t = useT();
  const n = useNotices(notices);
  return (
    <HeaderPanel
      label={t("Notifikasi")}
      title={t("Notifikasi")}
      trigger={(open, toggle) => <BellButton count={n.count} open={open} onClick={toggle} />}
    >
      {(close) => <NoticePanel notices={notices} visible={n.visible} dismiss={n.dismiss} onNavigate={close} {...rest} />}
    </HeaderPanel>
  );
}
