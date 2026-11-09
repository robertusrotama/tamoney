"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useRef, useState } from "react";
import { AmountInput, withDots } from "@/components/ui/AmountInput";
import { useT } from "@/components/I18n";
import { DateField } from "@/components/ui/DateField";
import { Field, FormError, Input } from "@/components/ui/Field";
import { Picker } from "@/components/ui/Picker";
import { WALLET_ICON } from "@/components/wallets/style";
import { AutoHeight } from "@/components/ui/AutoHeight";
import { Check } from "@/components/ui/Check";
import { Attachments } from "./Attachments";
import { PillTabs } from "@/components/ui/PillTabs";
import { useFormDone } from "@/components/ui/useFormDone";
import { useDefaultWalletId } from "@/components/wallets/DefaultWallet";
import { TransferForm } from "@/components/wallets/TransferForm";
import { saveTransaction } from "@/lib/actions/transactions";
import type { ReceiptDraft } from "@/lib/receipt-text";
import { DEFAULT_ICON, noteSuggestions } from "@/lib/note-suggestions";
import { SlideToSave, saveOrigin } from "@/components/ui/SlideToSave";
import { AmountDisplay, Keypad, useAmountPad } from "./AmountPad";
import { Chips, DateChips, type Saved } from "./QuickPicks";
import { todayWib, wibDate } from "@/lib/reports";
import type { Category, Tx, Wallet } from "@/lib/types";
import { canTransact } from "@/lib/wallet-groups";

type Kind = "expense" | "income" | "transfer";

/**
 * Catat: expense / income / transfer in one place (transfer only when creating; an edit keeps its type).
 * wallets = active wallets (plus the edited row's own).
 */
export function TxForm({
  wallets: allWallets,
  categories,
  initial,
  onDone,
  budgetPeriod,
  prefill,
  external,
}: {
  wallets: Wallet[];
  categories: Category[];
  initial?: Tx;
  /** Gets what was saved (the result screen shows it). */
  onDone?: (saved?: Saved) => void;
  /** Running salary period: offers "Masukkan ke budget bulanan" for income. */
  budgetPeriod?: { id: string; label: string };
  /** A detected receipt (Catat → Pakai foto): the form opens filled in, to check and save. */
  prefill?: ReceiptDraft;
  /** Saved by a button outside (the Catat card's Simpan): no save control of its own, and the form gets an id for it. */
  external?: boolean;
}) {
  const wallets = allWallets.filter((w) => canTransact(w.type)); // an Investasi Aktif wallet takes no manual transactions
  // Captured at submit, handed to onDone once the save succeeds.
  const last = useRef<Saved>(undefined);
  const done = useCallback(() => onDone?.(last.current), [onDone]);
  const { state, pending, onSubmit, version } = useFormDone(saveTransaction, done);
  const t = useT();
  const [kind, setKind] = useState<Kind>(prefill?.kind ?? (initial?.kind === "income" ? "income" : "expense"));
  // An edited income keeps the period it already tops up; a new one can join the running period.
  const period = initial?.budget_period_id ? { id: initial.budget_period_id, label: "" } : budgetPeriod;
  const [toBudget, setToBudget] = useState(!!initial?.budget_period_id);
  // "Tagih ke teman": you paid for others and need to collect it back.
  const [owed, setOwed] = useState(!!initial?.owed_amount);
  const [owedAmount, setOwedAmount] = useState(initial?.owed_amount ? withDots(String(initial.owed_amount)) : "");
  // Kept here (not in the form) so switching Pengeluaran ↔ Pemasukan keeps the chosen wallet.
  const defaultWallet = useDefaultWalletId(wallets);
  const [walletId, setWalletId] = useState(initial?.wallet_id ?? prefill?.walletId ?? defaultWallet);
  // Raw keypad text ("20000+5000"); the form posts its sum.
  const { expr, total, pad, typing, openPad, closePad, key } = useAmountPad(initial?.amount ?? prefill?.amount, !initial);
  const startCategory = (k: Kind) => (prefill?.kind === k ? (prefill.categoryId ?? "") : initial?.kind === k ? (initial.category_id ?? "") : "");
  const [categoryId, setCategoryId] = useState(startCategory(kind));
  const [note, setNote] = useState(prefill?.note ?? initial?.note ?? "");
  const today = todayWib();
  const [date, setDate] = useState(prefill?.date ?? (initial ? wibDate(initial.occurred_at) : today));
  // Field defaults from the detected receipt (only the transfer form still reads it).
  const scan = prefill ?? null;
  // After a save attempt, every required field still empty turns red (and says what to do).
  const [tried, setTried] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  if (wallets.length === 0) {
    return (
      <p className="text-sm text-on-surface-variant">
        {t("Buat dompet dulu sebelum mencatat transaksi.")}{" "}
        <Link href="/dompet" className="font-semibold text-primary hover:underline">
          {t("Ke Kelola Dompet")}
        </Link>
      </p>
    );
  }

  const switchKind = (k: Kind) => {
    setKind(k);
    setCategoryId(startCategory(k));
  };
  const switcher = (
    <PillTabs
      value={kind}
      onChange={switchKind}
      options={[
        {
          value: "expense",
          label: t("Pengeluaran"),
          icon: "north_east",
          tone: "bg-pink",
        },
        {
          value: "income",
          label: t("Pemasukan"),
          icon: "south_west",
          tone: "bg-primary",
        },
        ...(initial
          ? []
          : [
              {
                value: "transfer" as const,
                label: t("Transfer"),
                icon: "swap_horiz",
                tone: "bg-positive",
              },
            ]),
      ]}
    />
  );

  const options = categories.filter((c) => c.kind === kind);
  const category = options.find((c) => c.id === categoryId);
  const miss = { amount: !total, wallet: !walletId, category: !category };
  const invalid = miss.amount || miss.wallet || miss.category;
  const err = (k: keyof typeof miss, msg: string) => (tried && miss[k] ? t(msg) : undefined);
  // Blocks the save and shows what is missing; the first red field scrolls into view (on a phone the amount opens its keypad).
  const refuse = () => {
    setTried(true);
    if (miss.amount) openPad();
    requestAnimationFrame(() => formRef.current?.querySelector("[data-invalid]")?.scrollIntoView({ block: "center", behavior: "smooth" }));
  };
  const suggestions = kind === "transfer" ? [] : noteSuggestions(category, options, kind);
  // One tab bar for all three kinds (so its pill always slides), and the same crossfade for every switch below it.
  return (
    <div className="space-y-6">
      {switcher}
      {/* popLayout: the new form is in place (and measured) at once while the old one fades out on top,
          so AutoHeight glides straight from the old height to the new one. */}
      <AutoHeight>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={kind}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: "spring", bounce: 0, duration: 0.25 }}
          >
            {kind === "transfer" ? (
              wallets.length < 2 ? (
                <p className="text-[15px] text-on-surface-variant">{t("Butuh minimal 2 dompet aktif untuk transfer.")}</p>
              ) : (
                <TransferForm
                  wallets={wallets}
                  onDone={onDone}
                  external={external}
                  prefill={
                    scan?.kind === "transfer"
                      ? { walletId: scan.walletId, toWalletId: scan.toWalletId, amount: scan.amount, note: scan.note, date: scan.date }
                      : undefined
                  }
                />
              )
            ) : (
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
                  last.current = { kind, amount: total, label: category?.name ?? t("Tanpa kategori"), icon: category?.icon ?? (kind === "income" ? "south_west" : "north_east"), origin: saveOrigin(e.currentTarget) };
                  onSubmit(e);
                }}
              >
                {initial && <input type="hidden" name="id" value={initial.id} />}
                <input type="hidden" name="kind" value={kind} />
                <input type="hidden" name="amount" value={total ? String(total) : ""} />

                <AmountDisplay expr={expr} onOpen={openPad} onKey={key} typing={typing} error={err("amount", "Isi nominal")} tone={kind === "income" ? "text-positive" : undefined} />

                <AnimatePresence mode="wait" initial={false}>
                  {pad && <Keypad key="pad" onKey={key} onClose={closePad} />}
                </AnimatePresence>

                {/* Hidden (not unmounted) under the keypad, so what's typed below survives opening it. */}
                <div className={pad ? "hidden" : "mt-6 space-y-5"}>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t("Dompet")} error={err("wallet", "Pilih dompet")}>
                      <Picker
                        name="wallet_id"
                        label={t("Dompet")}
                        value={walletId}
                        onChange={setWalletId}
                        options={wallets.map((w) => ({ value: w.id, label: w.name, icon: WALLET_ICON[w.type] }))}
                      />
                    </Field>
                    <Field label={t("Kategori")} error={err("category", "Pilih kategori")}>
                      <Picker
                        name="category_id"
                        label={t("Kategori")}
                        value={categoryId}
                        onChange={setCategoryId}
                        options={options.map((c) => ({ value: c.id, label: c.name, icon: c.icon }))}
                      />
                    </Field>
                  </div>

                  <div className="space-y-3">
                    <Field label={t("Catatan")}>
                      <Input name="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder={t("Contoh: Makan siang mie ayam")} />
                    </Field>
                    {suggestions.length > 0 && (
                      <Chips
                        items={suggestions.map((s) => ({ key: s, label: t(s), on: note === t(s) }))}
                        onPick={(s) => {
                          setNote(t(s));
                          // A default chip (e.g. Sarapan with no category yet) also picks its category.
                          if (!category) setCategoryId(options.find((c) => c.icon === DEFAULT_ICON[kind])?.id ?? "");
                        }}
                      />
                    )}
                  </div>

                  <div className="space-y-3">
                    <Field label={t("Tanggal")}>
                      <DateField key={date} name="occurred_at" label={t("Tanggal")} today={today} defaultValue={date} onChange={setDate} />
                    </Field>
                    <DateChips date={date} today={today} onPick={setDate} />
                  </div>

                  {kind === "expense" && (
                    <>
                      {owed && <input type="hidden" name="owed" value="1" />}
                      <Check
                        checked={owed}
                        onChange={(v) => {
                          setOwed(v);
                        }}
                        hint={initial?.owed_settled_at ? t("Sudah dibayar kembali") : t("Masuk notifikasi sampai ditandai sudah dibayar")}
                      >
                        {t("Tagih ke teman")}
                      </Check>
                      {owed && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field label={t("Yang ditagih (opsional)")}>
                            <AmountInput name="owed_amount" value={owedAmount} onChange={setOwedAmount} required={false} />
                          </Field>
                          <Field label={t("Ke siapa")}>
                            <Input name="owed_note" defaultValue={initial?.owed_note ?? ""} maxLength={100} placeholder={t("Contoh: Budi, Sari")} />
                          </Field>
                        </div>
                      )}
                    </>
                  )}

                  {kind === "income" && period && (
                    <>
                      <input type="hidden" name="budget_period" value={toBudget ? period.id : ""} />
                      <Check
                        checked={toBudget}
                        onChange={setToBudget}
                        hint={
                          period.label
                            ? t("Ditambahkan ke budget {month}, dibagi sesuai persentase pos", { month: period.label })
                            : t("Dibagi sesuai persentase pos")
                        }
                      >
                        {t("Masukkan ke budget bulanan")}
                      </Check>
                    </>
                  )}

                  <Attachments existing={initial?.attachments} />

                  <FormError message={state.error} />
                  {!external && (
                    <div className="pt-4">
                      <SlideToSave label={pending ? t("Menyimpan…") : t("Geser untuk simpan")} buttonLabel={pending ? t("Menyimpan…") : t("Simpan")} pending={pending} blocked={invalid} onBlocked={refuse} />
                    </div>
                  )}
                </div>
              </form>
            )}
          </motion.div>
        </AnimatePresence>
      </AutoHeight>
    </div>
  );
}

