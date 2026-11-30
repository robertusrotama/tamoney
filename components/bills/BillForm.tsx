"use client";

import { useState, type ReactNode } from "react";
import { useT } from "@/components/I18n";
import { AmountInput } from "@/components/ui/AmountInput";
import { Button, IconButton, type ButtonVariant } from "@/components/ui/Button";
import { Check } from "@/components/ui/Check";
import { DateField } from "@/components/ui/DateField";
import { Dialog, useDialog } from "@/components/ui/Dialog";
import { Field, FormError, Input } from "@/components/ui/Field";
import { Picker } from "@/components/ui/Picker";
import { Segmented } from "@/components/ui/Segmented";
import { useFormDone } from "@/components/ui/useFormDone";
import { WALLET_ICON } from "@/components/wallets/style";
import { saveBill } from "@/lib/actions/bills";
import { resolveBankLogo } from "@/lib/bank-logo-match";
import { todayWib } from "@/lib/reports";
import type { Bill, Cadence, Category, Wallet } from "@/lib/types";
import { BillVisualPicker } from "./BillVisualPicker";

const CADENCE: { value: Cadence; label: string }[] = [
  { value: "weekly", label: "Mingguan" },
  { value: "monthly", label: "Bulanan" },
  { value: "yearly", label: "Tahunan" },
];

/** `external` = saved by a button outside it (the card at the bottom of Rencana's list, `form="plan-form"`). */
export function BillForm({ bill, wallets, categories, onDone, external }: { bill?: Bill; wallets: Wallet[]; categories: Category[]; onDone: () => void; external?: boolean }) {
  const t = useT();
  const { state, pending, onSubmit } = useFormDone(saveBill, onDone);
  const today = todayWib();
  const langganan = categories.find((c) => c.name === "Langganan");
  const [name, setName] = useState(bill?.name ?? "");
  const [logoUrl, setLogoUrl] = useState(bill?.logo_url ?? "");
  const [coverUrl, setCoverUrl] = useState(bill?.cover_url ?? "");
  const [category, setCategory] = useState(bill?.category_id ?? langganan?.id ?? "");
  const [cadence, setCadence] = useState<Cadence>(bill?.cadence ?? "monthly");
  const [autoDebit, setAutoDebit] = useState(bill?.auto_debit ?? false);
  // Icon follows the category until the bill has its own.
  const icon = bill?.icon ?? categories.find((c) => c.id === category)?.icon ?? "receipt_long";

  return (
    <form method="post" id={external ? "plan-form" : undefined} onSubmit={onSubmit} className="space-y-4">
      {bill && <input type="hidden" name="id" value={bill.id} />}
      <input type="hidden" name="icon" value={icon} />
      <input type="hidden" name="logo_url" value={logoUrl} />
      <input type="hidden" name="cover_url" value={coverUrl} />
      <input type="hidden" name="cadence" value={cadence} />

      <Field label="Nama tagihan">
        <Input
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={50}
          placeholder="Contoh: Netflix, Kost, Wifi"
          className="rounded-full!"
          required
        />
      </Field>

      <div className="space-y-2">
        <span className="block px-1 text-[13px] font-medium text-on-surface-variant">{t("Logo & cover")}</span>
        <div className="rounded-[20px] bg-inset p-3">
          <BillVisualPicker
            querySeed={name}
            icon={icon}
            logoUrl={logoUrl}
            coverUrl={coverUrl}
            onLogoChange={setLogoUrl}
            onCoverChange={setCoverUrl}
          />
        </div>
      </div>

      <AmountInput name="amount" defaultValue={bill?.amount} large round />
      <Segmented value={cadence} onChange={setCadence} options={CADENCE} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Jatuh tempo berikutnya">
          <DateField name="next_due" label="Jatuh tempo berikutnya" today={today} defaultValue={bill?.next_due ?? today} max={null} round />
        </Field>
        <Field label="Ingatkan">
          <Picker
            name="remind_days"
            label="Ingatkan"
            defaultValue={String(bill?.remind_days ?? 3)}
            round
            options={[0, 1, 2, 3, 5, 7, 14].map((n) => ({ value: String(n), label: n === 0 ? "Pada hari H" : `${n} hari sebelumnya` }))}
          />
        </Field>
        <Field label="Kategori">
          <Picker
            name="category_id"
            label="Kategori"
            placeholder="Pilih kategori"
            value={category}
            onChange={setCategory}
            round
            options={categories.map((c) => ({ value: c.id, label: c.name, icon: c.icon }))}
          />
        </Field>
        <Field label="Bayar dari">
          <Picker
            name="wallet_id"
            label="Bayar dari"
            placeholder="Pilih dompet"
            defaultValue={bill?.wallet_id ?? ""}
            round
            options={wallets.map((w) => ({
              value: w.id,
              label: w.name,
              icon: WALLET_ICON[w.type],
              logo: resolveBankLogo(w.logo, w.name)?.key,
            }))}
          />
        </Field>
      </div>
      <input type="hidden" name="auto_debit" value={autoDebit ? "1" : "0"} />
      <Check checked={autoDebit} onChange={setAutoDebit} hint="Pengeluaran dicatat otomatis dari dompet di atas pada hari jatuh tempo.">
        Auto debet
      </Check>
      <FormError message={state.error} />
      {!external && (
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Menyimpan…" : bill ? "Simpan" : "Tambah tagihan"}
        </Button>
      )}
    </form>
  );
}

/** Add (button) or edit (icon button) a bill. categories = expense categories. */
export function BillDialog({
  bill,
  wallets,
  categories,
  variant = "tonal",
  children,
}: {
  bill?: Bill;
  wallets: Wallet[];
  categories: Category[];
  variant?: ButtonVariant | "icon";
  children: ReactNode;
}) {
  const d = useDialog();
  return (
    <>
      {variant === "icon" ? (
        <IconButton onClick={d.show} aria-label={`Ubah ${bill?.name ?? "tagihan"}`}>
          {children}
        </IconButton>
      ) : (
        <Button variant={variant} onClick={d.show} data-add={bill ? undefined : "bill"}>
          {children}
        </Button>
      )}
      <Dialog open={d.open} origin={d.origin} onClose={d.close} title={bill ? "Ubah tagihan" : "Tambah tagihan"}>
        <BillForm bill={bill} wallets={wallets} categories={categories} onDone={d.close} />
      </Dialog>
    </>
  );
}
