"use client";

import { useState, useTransition } from "react";
import { useLocale } from "@/components/I18n";
import { Button, IconButton } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { setBillArchived, skipBill } from "@/lib/actions/bills";
import { dueLabel, dueStatus } from "@/lib/bills";
import type { BillPayment } from "@/lib/queries";
import { wibDate } from "@/lib/reports";
import type { Bill, Category, Wallet } from "@/lib/types";
import { BillForm } from "./BillForm";
import { PayBillButton } from "./PayBill";

const CADENCE_LABEL = { weekly: "Mingguan", monthly: "Bulanan", yearly: "Tahunan" };
const fmt = (locale: string, d: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...o, timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/** "Tiap tanggal 5" / "Tiap Senin" / "Tiap 5 Maret", from the bill's next due date. */
function every(b: Bill, locale: string) {
  if (b.cadence === "weekly") return `Tiap ${fmt(locale, b.next_due, { weekday: "long" })}`;
  const day = b.due_day ?? Number(b.next_due.slice(8));
  return b.cadence === "monthly" ? `Tiap tanggal ${day}` : `Tiap ${day} ${fmt(locale, b.next_due, { month: "long" })}`;
}

/** The picked bill in full (right column of Rencana → Tagihan): what it is, when it is due, what was paid and when, and its actions. */
export function BillDetail({
  bill,
  payments,
  wallets,
  allWallets,
  categories,
  today,
}: {
  bill: Bill;
  payments: BillPayment[];
  wallets: Wallet[];
  allWallets: Wallet[];
  categories: Category[];
  today: string;
}) {
  const locale = useLocale();
  const [confirm, dialog] = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [editing, setEditing] = useState(false);
  const s = dueStatus(bill, today);
  const walletName = (id: string) => allWallets.find((w) => w.id === id)?.name ?? "—";
  const category = categories.find((c) => c.id === bill.category_id);
  const history = payments.filter((p) => p.bill_id === bill.id);
  const run = (fn: () => Promise<{ error?: string }>) => start(async () => setError((await fn()).error));

  const skip = async () => {
    if (
      await confirm({ title: `Lewati ${bill.name}?`, message: "Jatuh tempo pindah ke periode berikutnya tanpa mencatat pengeluaran.", confirmLabel: "Lewati" })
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

  const info: [string, string][] = [
    ["Jatuh tempo berikutnya", fmt(locale, bill.next_due, { day: "numeric", month: "long", year: "numeric" })],
    ["Siklus", `${CADENCE_LABEL[bill.cadence]} · ${every(bill, locale)}`],
    ["Bayar dari", walletName(bill.wallet_id)],
    ["Kategori", category?.name ?? "—"],
    ["Pengingat", bill.remind_days === 0 ? "Pada hari H" : `${bill.remind_days} hari sebelumnya`],
    ["Auto debet", bill.auto_debit ? "Aktif" : "Nonaktif"],
  ];

  if (editing)
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 px-1">
          <h3 className="text-[18px] font-semibold tracking-[-0.01em]">Ubah tagihan</h3>
          <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
            Batal
          </Button>
        </div>
        <BillForm bill={bill} wallets={wallets} categories={categories} onDone={() => setEditing(false)} />
      </div>
    );

  return (
    <div className="space-y-4">
      {dialog}
      <div className="rounded-[16px] bg-inset p-4">
        <div className="flex items-start gap-3">
          <span
            className={`flex size-11 shrink-0 items-center justify-center rounded-[12px] ${s.kind === "late" ? "bg-negative-container text-negative" : "bg-card text-primary"}`}
          >
            <Icon name={bill.icon} className="text-[24px]" filled />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[20px] leading-tight font-semibold tracking-[-0.02em]">{bill.name}</h3>
            <p
              className={`text-[13px] ${s.kind === "late" ? "font-semibold text-negative" : s.kind === "soon" ? "font-semibold text-warning" : "text-on-surface-variant"}`}
            >
              {dueLabel(s)}
            </p>
          </div>
          <IconButton aria-label={`Arsipkan ${bill.name}`} onClick={archive} disabled={pending} className="-mt-1 -mr-1">
            <Icon name="archive" className="text-[20px]" />
          </IconButton>
        </div>
        <Money value={bill.amount} className="mt-3 block text-[clamp(2rem,1.5rem+2.5vw,2.75rem)] leading-tight font-bold tracking-[-0.03em]" />
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <PayBillButton bill={bill} wallets={wallets} size="md" />
          <Button variant="tonal" size="md" onClick={() => setEditing(true)}>
            <Icon name="edit" className="text-[18px]" /> Ubah
          </Button>
          <Button variant="outline" size="md" onClick={skip} disabled={pending}>
            <Icon name="skip_next" className="text-[18px]" /> Lewati periode ini
          </Button>
        </div>
        {error && <p className="mt-2 text-[13px] text-negative">{error}</p>}
      </div>

      <dl className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
        {info.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-4 border-b border-outline py-3 text-[14px]">
            <dt className="text-on-surface-variant">{k}</dt>
            <dd className="text-right font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      <section>
        <div className="mb-2 flex items-baseline justify-between px-1">
          <h3 className="text-[15px] font-semibold">Riwayat pembayaran</h3>
        </div>
        {history.length === 0 ? (
          <p className="rounded-[16px] bg-inset px-4 py-6 text-center text-[14px] text-on-surface-variant">Belum ada pembayaran tercatat.</p>
        ) : (
          <ul className="divide-y divide-outline overflow-hidden rounded-[16px] bg-inset">
            {history.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-positive-container text-positive">
                  <Icon name="check" className="text-[18px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium">
                    {fmt(locale, wibDate(p.occurred_at), { weekday: "short", day: "numeric", month: "long", year: "numeric" })}
                  </p>
                  <p className="truncate text-[13px] text-on-surface-variant">{walletName(p.wallet_id)}</p>
                </div>
                <Money value={p.amount} className="text-[15px] font-semibold" />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
