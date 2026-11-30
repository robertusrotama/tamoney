"use client";

import { useT } from "@/components/I18n";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { pctLabel, type InvestInsight as Insight } from "@/lib/portfolio";
import type { Wallet } from "@/lib/types";
import { WALLET_ICON } from "./style";

const tone = (n: number) => (n > 0 ? "text-positive" : n < 0 ? "text-negative" : "text-on-surface-variant");

/** Investasi → Insight: everything invested, how it splits over the wallets, and the stock gain or loss with the best and worst position. */
export function InvestInsight({ insight, wallets }: { insight: Insight | null; wallets: Wallet[] }) {
  const t = useT();
  if (!insight)
    return (
      <EmptyState icon="show_chart" title={t("Belum ada dompet investasi")}>
        <p className="text-[15px]">{t("Buat dompet Investasi Pasif untuk buying power, lalu Investasi Aktif untuk sahammu.")}</p>
      </EmptyState>
    );

  const { stocks, best, worst } = insight;
  const split = wallets.filter((w) => !w.archived_at && (w.type === "investment" || w.type === "stock") && w.balance > 0).sort((a, b) => b.balance - a.balance);
  const row = "flex items-center justify-between gap-3 border-t border-outline py-3 text-[14px] first:border-t-0";

  return (
    <div className="space-y-4 px-2 pb-2 md:min-h-0 md:flex-1 md:overflow-y-auto">
      <section className="rounded-[20px] bg-inset p-4">
        <p className="text-[13px] text-on-surface-variant">{t("Total investasimu")}</p>
        <Money value={insight.total} sensitive className="font-display block text-[38px] leading-[1.08] sm:text-[42px]" />
        {stocks.cost > 0 && (
          <p className={`mt-2 flex items-center gap-1 text-[14px] tabular-nums ${tone(stocks.pl)}`}>
            <Icon name={stocks.pl < 0 ? "arrow_drop_down" : "arrow_drop_up"} className="text-[20px]" />
            <Money value={Math.abs(stocks.pl)} sensitive /> <span className="opacity-80">{pctLabel(stocks.plPct === null ? null : Math.abs(stocks.plPct)).replace("+", "")}</span>
            <span className="text-on-surface-variant">· {stocks.pl < 0 ? t("rugi di saham") : t("untung di saham")}</span>
          </p>
        )}
      </section>

      {split.length > 0 && (
        <section className="rounded-[20px] bg-inset p-4">
          <h3 className="mb-1 text-[15px] font-semibold">{t("Tersebar di")}</h3>
          <ul>
            {split.map((w) => (
              <li key={w.id} className={row}>
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <Icon name={WALLET_ICON[w.type]} className="text-[18px] text-on-surface-variant" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{w.name}</span>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-card">
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(2, Math.round((w.balance / insight.total) * 100))}%` }} />
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <Money value={w.balance} sensitive className="block font-medium" />
                  <span className="block text-[12px] text-on-surface-variant tabular-nums">{Math.round((w.balance / insight.total) * 100)}%</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(best || worst) && (
        <section className="rounded-[20px] bg-inset p-4">
          <h3 className="mb-1 text-[15px] font-semibold">{t("Pergerakan saham")}</h3>
          {[
            { label: t("Terbaik"), m: best },
            { label: t("Terlemah"), m: worst },
          ].map(
            ({ label, m }) =>
              m && (
                <p key={label} className={row}>
                  <span>
                    <span className="block text-[12px] text-on-surface-variant">{label}</span>
                    <span className="font-semibold">{m.symbol}</span>
                  </span>
                  <span className={`text-right ${tone(m.pl)}`}>
                    <Money value={m.pl} sign="auto" sensitive className="block font-medium" />
                    <span className="text-[13px] tabular-nums">{pctLabel(m.plPct)}</span>
                  </span>
                </p>
              ),
          )}
        </section>
      )}
    </div>
  );
}
