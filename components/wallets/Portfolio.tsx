"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useT } from "@/components/I18n";
import { useOpenRow } from "@/components/transactions/TxCard";
import { Button, IconButton } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { deleteHolding } from "@/lib/actions/holdings";
import { isMarketOpen } from "@/lib/market-hours";
import { LOT, pctLabel, plPercent, positionValue } from "@/lib/portfolio";
import { wibTime } from "@/lib/reports";
import type { Holding, Wallet } from "@/lib/types";
import { HoldingForm, type HoldingMode } from "./HoldingForm";

const REVEAL = { initial: { height: 0, opacity: 0 }, animate: { height: "auto", opacity: 1 }, exit: { height: 0, opacity: 0 }, transition: { type: "spring", bounce: 0, duration: 0.35 } } as const;

/**
 * The stocks of an Investasi Aktif wallet: each position with what it cost against what it is worth now, and the
 * actions on it. `quotes` are live prices by code; a code without one falls back to its stored price.
 */
export function Portfolio({
  wallet,
  holdings,
  fundingName,
  quotes,
  at,
  status,
  onRefresh,
}: {
  wallet: Wallet;
  holdings: Holding[];
  fundingName: string;
  quotes: Record<string, number>;
  at: Date | null;
  status: "idle" | "ok" | "stale";
  onRefresh: () => void;
}) {
  const t = useT();
  const row = useOpenRow();
  const [confirm, confirmDialog] = useConfirm();
  const [form, setForm] = useState<{ mode: HoldingMode; holding?: Holding } | null>(null);
  const [opens, setOpens] = useState(0); // a fresh form for every opening
  const open = (mode: HoldingMode, holding?: Holding) => {
    setOpens((n) => n + 1);
    setForm({ mode, holding });
  };

  const remove = async (h: Holding) => {
    const ok = await confirm({
      title: t("Hapus {symbol}?", { symbol: h.symbol }),
      message: t("Posisi dihapus dari portofolio. Buying power tidak berubah."),
      confirmLabel: t("Hapus"),
      destructive: true,
    });
    if (ok) void deleteHolding(h.id);
  };

  const stamp = at?.toISOString() ?? holdings.map((h) => h.last_price_at).filter((x): x is string => !!x).sort().at(-1);
  const note =
    status === "stale"
      ? t("Harga tidak terbarui")
      : !isMarketOpen()
        ? t("Pasar tutup · harga penutupan terakhir")
        : stamp
          ? t("Diperbarui {time} WIB · tertunda ±15 mnt", { time: wibTime(stamp) })
          : t("Mengambil harga…");
  const dialogTitle = form?.holding
    ? { buy: t("Beli {symbol}", { symbol: form.holding.symbol }), sell: t("Jual {symbol}", { symbol: form.holding.symbol }), edit: t("Ubah {symbol}", { symbol: form.holding.symbol }), add: "" }[form.mode]
    : t("Tambah saham");

  return (
    <section className="space-y-2 rounded-[20px] bg-inset p-3">
      <div className="flex items-center justify-between gap-2 px-1">
        <h3 className="text-[16px] font-semibold tracking-[-0.01em]">{t("Portofolio")}</h3>
        <Button size="sm" variant="tonal" onClick={() => open("add")}>
          <Icon name="add" className="text-[18px]" /> {t("Tambah saham")}
        </Button>
      </div>

      {holdings.length === 0 ? (
        <EmptyState icon="show_chart" title={t("Belum ada saham")}>
          <p className="text-[15px]">{t("Ketuk Tambah saham untuk mencatat saham yang kamu pegang.")}</p>
        </EmptyState>
      ) : (
        <ul className="space-y-1.5">
          {holdings.map((h) => {
            const price = quotes[h.symbol] ?? h.last_price ?? h.avg_price;
            const value = positionValue(h, quotes[h.symbol]);
            const pl = value - h.shares * h.avg_price;
            const pct = plPercent(pl, h.shares * h.avg_price);
            const expanded = row.isOpen(h.id);
            return (
              <li key={h.id} data-open-row className="overflow-hidden rounded-[16px] bg-card">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => row.toggle(h.id)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                >
                  <span className="min-w-0">
                    <span className="block text-[17px] font-semibold">
                      {h.symbol} <span className="text-[13px] font-normal text-on-surface-variant tabular-nums">{t("{n} lot", { n: h.shares / LOT })}</span>
                    </span>
                    <span className="block text-[12px] text-on-surface-variant tabular-nums">
                      <Money value={h.avg_price} sensitive /> → <Money value={price} sensitive />
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <Money value={value} sensitive className="block text-[17px] font-semibold" />
                    <span className="block text-[13px] tabular-nums">
                      <Money value={pl} sign="auto" sensitive /> <span className={pl > 0 ? "text-positive" : pl < 0 ? "text-negative" : "text-on-surface-variant"}>{pctLabel(pct)}</span>
                    </span>
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div {...REVEAL} className="overflow-hidden">
                      <div className="flex flex-wrap gap-2 px-4 pb-3">
                        <Button size="sm" variant="tonal" onClick={() => open("buy", h)}>
                          {t("Beli lagi")}
                        </Button>
                        <Button size="sm" variant="tonal" onClick={() => open("sell", h)}>
                          {t("Jual")}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => open("edit", h)}>
                          {t("Ubah")}
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => void remove(h)}>
                          {t("Hapus")}
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex items-center justify-between gap-2 px-1">
        <p suppressHydrationWarning className={`text-[12px] tabular-nums ${status === "stale" ? "text-negative" : "text-on-surface-variant"}`}>
          {note}
        </p>
        <IconButton onClick={onRefresh} aria-label={t("Segarkan harga")}>
          <Icon name="refresh" className="text-[18px]" />
        </IconButton>
      </div>
      {confirmDialog}

      <Dialog open={!!form} onClose={() => setForm(null)} title={dialogTitle}>
        {form && (
          <HoldingForm
            key={opens}
            mode={form.mode}
            wallet={wallet}
            holding={form.holding}
            fundingName={fundingName}
            suggestedPrice={form.holding ? (quotes[form.holding.symbol] ?? form.holding.last_price ?? undefined) : undefined}
            onDone={() => setForm(null)}
          />
        )}
      </Dialog>
    </section>
  );
}
