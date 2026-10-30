"use client";

import { useState } from "react";
import { AmountInput, withDots } from "@/components/ui/AmountInput";
import { useT } from "@/components/I18n";
import { Button } from "@/components/ui/Button";
import { DateField } from "@/components/ui/DateField";
import { Field, FormError, Input } from "@/components/ui/Field";
import { Picker } from "@/components/ui/Picker";
import { useDefaultWalletId } from "./DefaultWallet";
import { WALLET_ICON } from "./style";
import { useFormDone } from "@/components/ui/useFormDone";
import { saveTransfer } from "@/lib/actions/transactions";
import { parseRupiah } from "@/lib/money";
import { todayWib, wibDate } from "@/lib/reports";
import type { Tx, Wallet } from "@/lib/types";

// Top-up amounts (e.g. e-money): each tap adds to the amount.
const TOP_UP = [50_000, 100_000, 1_000_000];

/** wallets = active wallets; an edited transfer also offers its own (possibly archived) wallets. */
type Prefill = { walletId?: string | null; toWalletId?: string | null; amount?: number; note?: string; date?: string | null };

/** `prefill` = a scanned receipt (new transfer only). */
export function TransferForm({ wallets, initial, onDone, prefill }: { wallets: Wallet[]; initial?: Tx; onDone?: () => void; prefill?: Prefill }) {
  const { state, pending, onSubmit, version } = useFormDone(saveTransfer, onDone);
  const t = useT();
  const options = wallets.map((w) => ({ value: w.id, label: w.name, icon: WALLET_ICON[w.type] }));
  const [amount, setAmount] = useState(initial ? withDots(String(initial.amount)) : prefill?.amount ? withDots(String(prefill.amount)) : "");
  const defaultWallet = useDefaultWalletId(wallets);

  return (
    <form method="post" onSubmit={onSubmit} key={version} className="space-y-4">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Dari dompet")}>
          <Picker
            name="wallet_id"
            label={t("Dari dompet")}
            placeholder={t("Pilih dompet")}
            defaultValue={initial?.wallet_id ?? prefill?.walletId ?? defaultWallet}
            options={options}
          />
        </Field>
        <Field label={t("Ke dompet")}>
          <Picker
            name="to_wallet_id"
            label={t("Ke dompet")}
            placeholder={t("Pilih dompet")}
            defaultValue={initial?.to_wallet_id ?? prefill?.toWalletId ?? ""}
            options={options}
          />
        </Field>
      </div>
      <div className="space-y-2">
        <AmountInput name="amount" value={amount} onChange={setAmount} large />
        {!initial && (
          <div className="flex gap-2">
            {TOP_UP.map((q) => (
              <Button
                key={q}
                type="button"
                variant="tonal"
                size="sm"
                onClick={() => setAmount(withDots(String((parseRupiah(amount) ?? 0) + q)))}
                className="flex-1 tabular-nums"
              >
                +{q >= 1_000_000 ? `${q / 1_000_000}${t("jt")}` : `${q / 1000}${t("rb")}`}
              </Button>
            ))}
          </div>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Catatan")}>
          <Input name="note" defaultValue={initial?.note ?? prefill?.note ?? ""} maxLength={200} placeholder={t("Opsional")} />
        </Field>
        <Field label={t("Tanggal")}>
          <DateField
            name="occurred_at"
            label={t("Tanggal")}
            today={todayWib()}
            defaultValue={initial ? wibDate(initial.occurred_at) : (prefill?.date ?? todayWib())}
          />
        </Field>
      </div>
      <FormError message={state.error} />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? t("Menyimpan…") : t("Transfer")}
      </Button>
    </form>
  );
}
