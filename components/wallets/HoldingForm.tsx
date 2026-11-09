"use client";

import { useState } from "react";
import { useT } from "@/components/I18n";
import { AmountInput, withDots } from "@/components/ui/AmountInput";
import { Button } from "@/components/ui/Button";
import { Check } from "@/components/ui/Check";
import { DateField } from "@/components/ui/DateField";
import { Field, FormError, Input } from "@/components/ui/Field";
import { Money } from "@/components/ui/Money";
import { useFormDone } from "@/components/ui/useFormDone";
import { buyHolding, sellHolding, updateHolding } from "@/lib/actions/holdings";
import { LOT, tradeAmount } from "@/lib/portfolio";
import { parseRupiah } from "@/lib/money";
import { todayWib } from "@/lib/reports";
import type { Holding, Wallet } from "@/lib/types";

/** add = a new stock · buy = more of one you hold · sell = some of it · edit = correct the position (no money moves). */
export type HoldingMode = "add" | "buy" | "sell" | "edit";

const ACTION = { add: buyHolding, buy: buyHolding, sell: sellHolding, edit: updateHolding } as const;

/** One form for the four things you do with a stock position. Mount it fresh (key) for each opening. */
export function HoldingForm({
  mode,
  wallet,
  holding,
  fundingName,
  suggestedPrice,
  onDone,
}: {
  mode: HoldingMode;
  wallet: Wallet;
  holding?: Holding;
  /** The buying power wallet's name: shown in what the trade does to it. */
  fundingName: string;
  /** The price now, to start the price field from. */
  suggestedPrice?: number;
  onDone: () => void;
}) {
  const { state, pending, onSubmit } = useFormDone(ACTION[mode], onDone);
  const t = useT();
  const [symbol, setSymbol] = useState("");
  const [lots, setLots] = useState(mode === "edit" && holding ? String(Math.round(holding.shares / LOT)) : "");
  const startPrice = mode === "edit" ? holding?.avg_price : suggestedPrice;
  const [price, setPrice] = useState(startPrice ? withDots(String(startPrice)) : "");
  const [held, setHeld] = useState(false);

  const owned = holding ? Math.round(holding.shares / LOT) : 0;
  const total = mode === "edit" ? 0 : tradeAmount(Number(lots) || 0, parseRupiah(price) ?? 0);
  const priceLabel = { add: "Harga beli per lembar", buy: "Harga beli per lembar", sell: "Harga jual per lembar", edit: "Harga rata-rata per lembar" }[mode];

  return (
    <form method="post" onSubmit={onSubmit} className="space-y-4">
      {(mode === "add" || mode === "buy") && <input type="hidden" name="wallet_id" value={wallet.id} />}
      {mode === "buy" && <input type="hidden" name="symbol" value={holding?.symbol} />}
      {mode === "sell" && <input type="hidden" name="holding_id" value={holding?.id} />}
      {mode === "edit" && <input type="hidden" name="id" value={holding?.id} />}

      {mode === "add" && (
        <Field label={t("Kode saham")}>
          <Input
            name="symbol"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
            maxLength={5}
            required
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="BBCA"
          />
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Jumlah lot")} hint={mode === "sell" ? t("Kamu punya {n} lot", { n: owned }) : undefined}>
          <Input name="lots" value={lots} onChange={(e) => setLots(e.target.value.replace(/\D/g, ""))} inputMode="numeric" required autoComplete="off" placeholder="1" />
        </Field>
        <Field label={t(priceLabel)}>
          <AmountInput name={mode === "edit" ? "avg_price" : "price"} value={price} onChange={setPrice} />
        </Field>
      </div>
      {mode !== "edit" && (
        <Field label={t("Tanggal")}>
          <DateField name="occurred_at" defaultValue={todayWib()} today={todayWib()} max={todayWib()} />
        </Field>
      )}
      {mode === "add" && (
        <>
          {held && <input type="hidden" name="held" value="1" />}
          <Check checked={held} onChange={setHeld} hint={t("Buying power tidak dipotong")}>
            {t("Sudah kupegang sebelumnya")}
          </Check>
        </>
      )}
      {mode !== "edit" && total > 0 && (
        <p className="px-1 text-[14px] text-on-surface-variant">
          {t("Total")} <Money value={total} className="font-semibold text-on-surface" />
          {mode === "sell" ? ` · ${t("Masuk ke {name}", { name: fundingName })}` : held ? "" : ` · ${t("Dipotong dari {name}", { name: fundingName })}`}
        </p>
      )}
      {mode === "edit" && <p className="px-1 text-[13px] text-on-surface-variant">{t("Hanya mengoreksi data posisi. Buying power tidak berubah.")}</p>}

      <FormError message={state.error} />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? t("Menyimpan…") : t("Simpan")}
      </Button>
    </form>
  );
}
