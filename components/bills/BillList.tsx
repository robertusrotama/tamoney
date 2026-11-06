"use client";

import { useState, useTransition } from "react";
import { useLocale } from "@/components/I18n";
import { IconButton } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { setBillArchived, skipBill } from "@/lib/actions/bills";
import { dueLabel, dueStatus } from "@/lib/bills";
import type { Bill, Category, Wallet } from "@/lib/types";
import { BillDialog } from "./BillForm";
import { PayBillButton } from "./PayBill";

const CADENCE_LABEL = { weekly: "Mingguan", monthly: "Bulanan", yearly: "Tahunan" };
const shortDate = (d: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

export function BillRow({
  bill,
  wallets,
  allWallets,
  categories,
  today,
}: {
  bill: Bill;
  wallets: Wallet[];
  allWallets: Wallet[];
  categories: Category[];
  today: string;
}) {
  const locale = useLocale();
  const [confirm, dialog] = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const s = dueStatus(bill, today);
  const wallet = allWallets.find((w) => w.id === bill.wallet_id)?.name;
  const run = (fn: () => Promise<{ error?: string }>) => start(async () => setError((await fn()).error));

  const skip = async () => {
    if (
      await confirm({ title: `Lewati ${bill.name}?`, message: `Jatuh tempo pindah ke periode berikutnya tanpa mencatat pengeluaran.`, confirmLabel: "Lewati" })
    )
      run(() => skipBill(bill.id, bill.next_due));
  };
  const archive = async () => {
    if (
      await confirm({
        title: `Arsipkan ${bill.name}?`,
        message: "Tagihan berhenti diingatkan. Riwayat pembayarannya tetap tersimpan.",
        confirmLabel: "Arsipkan",
        destructive: true,
      })
    )
      run(() => setBillArchived(bill.id, true));
  };

  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] ${s.kind === "late" ? "bg-negative-container text-negative" : "bg-primary-container text-primary"}`}
      >
        <Icon name={bill.icon} className="text-[20px]" filled />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[17px]">{bill.name}</p>
        <p className="truncate text-[13px] text-on-surface-variant">
          <span className={s.kind === "late" ? "font-semibold text-negative" : s.kind === "soon" ? "font-semibold text-warning" : ""}>
            {s.kind === "later" ? shortDate(bill.next_due, locale) : dueLabel(s)}
          </span>
          {" · "}
          {CADENCE_LABEL[bill.cadence]}
          {wallet && ` · ${wallet}`}
        </p>
        {error && <p className="text-[13px] text-negative">{error}</p>}
      </div>
      <Money value={bill.amount} className="hidden text-[15px] font-semibold sm:inline" />
      <PayBillButton bill={bill} wallets={wallets} />
      <div className="-mr-2 flex">
        <BillDialog bill={bill} wallets={wallets} categories={categories} variant="icon">
          <Icon name="edit" className="text-[18px]" />
        </BillDialog>
        <IconButton aria-label={`Lewati ${bill.name} periode ini`} onClick={skip} disabled={pending}>
          <Icon name="skip_next" className="text-[20px]" />
        </IconButton>
        <IconButton aria-label={`Arsipkan ${bill.name}`} onClick={archive} disabled={pending}>
          <Icon name="archive" className="text-[18px]" />
        </IconButton>
      </div>
      {dialog}
    </div>
  );
}
