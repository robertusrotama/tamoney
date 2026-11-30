"use client";

import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/components/I18n";
import { Field, FormError, Input } from "@/components/ui/Field";
import { Picker } from "@/components/ui/Picker";
import { SlideToSave, saveOrigin } from "@/components/ui/SlideToSave";
import { AmountDisplay, Keypad, useAmountPad } from "@/components/transactions/AmountPad";
import { Chips, DatePicks, type Saved } from "@/components/transactions/QuickPicks";
import { resolveBankLogo } from "@/lib/bank-logo-match";
import { useDefaultWalletId } from "./DefaultWallet";
import { WALLET_ICON } from "./style";
import { useFormDone } from "@/components/ui/useFormDone";
import { saveTransfer } from "@/lib/actions/transactions";
import { TRANSFER_NOTES } from "@/lib/note-suggestions";
import { todayWib, wibDate } from "@/lib/reports";
import type { Tx, Wallet } from "@/lib/types";
import { canTransact } from "@/lib/wallet-groups";

// Top-up amounts (e.g. e-money): each tap adds to the amount.
const TOP_UP = [50_000, 100_000, 1_000_000];

/** wallets = active wallets; an edited transfer also offers its own (possibly archived) wallets. */
type Prefill = { walletId?: string | null; toWalletId?: string | null; amount?: number; note?: string; date?: string | null };

/** Same shape as Catat's expense form: amount (keypad) first, then wallets, note and date. `prefill` = a scanned receipt (new transfer only). */
export function TransferForm({
  wallets: allWallets,
  initial,
  onDone,
  onSaving,
  hideSave,
  prefill,
  external,
}: {
  wallets: Wallet[];
  initial?: Tx;
  onDone?: (saved?: Saved) => void;
  onSaving?: (draft: Saved | null) => void;
  hideSave?: boolean;
  prefill?: Prefill;
  /** Saved by a button outside (the Catat card's Simpan): no save control of its own, and the form gets an id for it. */
  external?: boolean;
}) {
  const wallets = allWallets.filter((w) => canTransact(w.type)); // an Investasi Aktif wallet takes no manual transfers
  const last = useRef<Saved>(undefined);
  const done = useCallback(() => onDone?.(last.current), [onDone]);
  const { state, pending, onSubmit, version } = useFormDone(saveTransfer, done);
  useEffect(() => {
    if (state.error) onSaving?.(null);
  }, [state, onSaving]);
  const t = useT();
  const options = wallets.map((w) => ({ value: w.id, label: w.name, icon: WALLET_ICON[w.type], logo: resolveBankLogo(w.logo, w.name)?.key }));
  const { expr, setExpr, total, pad, typing, openPad, closePad, key } = useAmountPad(initial?.amount ?? prefill?.amount, !initial);
  const defaultWallet = useDefaultWalletId(wallets);
  const [from, setFrom] = useState(initial?.wallet_id ?? prefill?.walletId ?? defaultWallet);
  const [to, setTo] = useState(initial?.to_wallet_id ?? prefill?.toWalletId ?? "");
  const [note, setNote] = useState(initial?.note ?? prefill?.note ?? "");
  const today = todayWib();
  const [date, setDate] = useState(initial ? wibDate(initial.occurred_at) : (prefill?.date ?? today));
  const name = (id: string) => wallets.find((w) => w.id === id)?.name ?? "";
  // After a save attempt, every required field still empty turns red (and says what to do).
  const [tried, setTried] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const miss = { amount: !total, from: !from, to: !to || to === from };
  const invalid = miss.amount || miss.from || miss.to;
  const refuse = () => {
    setTried(true);
    if (miss.amount) openPad();
    requestAnimationFrame(() => formRef.current?.querySelector("[data-invalid]")?.scrollIntoView({ block: "center", behavior: "smooth" }));
  };

  return (
    <form
      method="post"
      id={external ? "catat-form" : undefined}
      ref={formRef}
      key={version}
      onSubmit={(e) => {
        if (invalid) {
          e.preventDefault();
          return refuse();
        }
        const ref = (id: string) => {
          const w = wallets.find((x) => x.id === id);
          return w && { name: w.name, icon: WALLET_ICON[w.type], logo: resolveBankLogo(w.logo, w.name)?.key };
        };
        last.current = {
          kind: "transfer",
          amount: total,
          label: `${name(from)} → ${name(to)}`,
          icon: "swap_horiz",
          origin: saveOrigin(e.currentTarget),
          wallet: ref(from),
          to: ref(to),
          note: note.trim() || undefined,
          date,
        };
        onSaving?.(last.current);
        onSubmit(e);
      }}
    >
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="amount" value={total ? String(total) : ""} />

      <AmountDisplay expr={expr} onOpen={openPad} onKey={key} typing={typing} error={tried && miss.amount ? t("Isi nominal") : undefined} />
      {!initial && (
        <div className="mt-4">
          <Chips
            items={TOP_UP.map((q) => ({ key: String(q), label: `+${q >= 1_000_000 ? `${q / 1_000_000}${t("jt")}` : `${q / 1000}${t("rb")}`}` }))}
            onPick={(q) => setExpr(String(total + Number(q)))}
          />
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        {pad && <Keypad key="pad" onKey={key} onClose={closePad} />}
      </AnimatePresence>

      {/* Hidden (not unmounted) under the keypad, so the fields keep what was picked. */}
      <div className={pad ? "hidden" : "mt-6 space-y-5"}>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("Dari dompet")} error={tried && miss.from ? t("Pilih dompet") : undefined}>
            <Picker name="wallet_id" label={t("Dari dompet")} placeholder={t("Pilih dompet")} value={from} onChange={setFrom} options={options} round />
          </Field>
          <Field label={t("Ke dompet")} error={tried && miss.to ? (to ? t("Dompet tujuan harus berbeda") : t("Pilih dompet")) : undefined}>
            <Picker name="to_wallet_id" label={t("Ke dompet")} placeholder={t("Pilih dompet")} value={to} onChange={setTo} options={options} round />
          </Field>
        </div>

        <div className="space-y-3">
          <Field label={t("Catatan")}>
            <Input name="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder={t("Opsional")} className="rounded-full!" />
          </Field>
          <Chips items={TRANSFER_NOTES.map((s) => ({ key: s, label: t(s), on: note === t(s) }))} onPick={(s) => setNote(t(s))} />
        </div>

        <div className="space-y-1.5">
          <span className="block px-1 text-[13px] font-medium text-on-surface-variant">{t("Tanggal")}</span>
          <DatePicks name="occurred_at" date={date} today={today} onPick={setDate} />
        </div>

        {external ? (
          <FormError message={state.error} />
        ) : (
          <SlideToSave
            label={pending ? t("Menyimpan…") : t("Geser untuk transfer")}
            buttonLabel={pending ? t("Menyimpan…") : t("Transfer")}
            pending={pending}
            blocked={invalid}
            onBlocked={refuse}
            error={state.error}
            hidden={pad}
            covered={hideSave}
            noSpinner={!!onSaving}
          />
        )}
      </div>
    </form>
  );
}
