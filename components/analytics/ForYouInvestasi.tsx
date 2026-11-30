"use client";

import type { useT } from "@/components/I18n";
import { CountUp } from "@/components/wrapped/RekapMotion";
import { formatRupiah } from "@/lib/money";
import { pctLabel, type InvestInsight } from "@/lib/portfolio";
import { Show, type ForYouSection } from "./ForYouCard";

type T = ReturnType<typeof useT>;

const kicker = "text-[13px] text-on-surface-variant";
const big = "font-display text-[38px] leading-[1.08] tabular-nums";
const line = "flex items-center justify-between border-t border-outline py-3 text-[14px] last:border-b";
const tone = (n: number) => (n > 0 ? "text-positive" : n < 0 ? "text-negative" : "");
const signed = (n: number) => `${n > 0 ? "+" : ""}${formatRupiah(n)}`;

/**
 * Pages of the For You card about investing: the total with how the stocks are doing, then the best and worst stock. Not tied to
 * the period picked on the heatmap (prices are the last known ones). Nothing without an investment wallet.
 */
export function investasiSections(insight: InvestInsight | null, t: T): ForYouSection[] {
  if (!insight) return [];
  const { stocks, best, worst } = insight;

  const sections: ForYouSection[] = [
    {
      key: "investasi-total",
      alone: true,
      node: (active) => (
        <div className="space-y-5">
          <Show active={active}>
            <p className={kicker}>{t("Total investasimu")}</p>
            <p className={big}>{active ? <CountUp value={insight.total} /> : formatRupiah(insight.total)}</p>
            {insight.passive > 0 && <p className="mt-1 text-[14px] text-on-surface-variant tabular-nums">{t("{x} di investasi pasif", { x: formatRupiah(insight.passive) })}</p>}
          </Show>
          {stocks.cost > 0 && (
            <Show active={active} i={1}>
              <p className={`${line} border-t`}>
                <span className="text-on-surface-variant">{t("Modal saham")}</span>
                <span className="font-medium tabular-nums">{formatRupiah(stocks.cost)}</span>
              </p>
              <p className={line}>
                <span className="text-on-surface-variant">{t("Nilai saham")}</span>
                <span className="font-medium tabular-nums">{formatRupiah(stocks.value)}</span>
              </p>
              <p className={line}>
                <span className="text-on-surface-variant">{stocks.pl < 0 ? t("Rugi") : t("Untung")}</span>
                <span className={`font-medium tabular-nums ${tone(stocks.pl)}`}>
                  {signed(stocks.pl)} {pctLabel(stocks.plPct) && `(${pctLabel(stocks.plPct)})`}
                </span>
              </p>
            </Show>
          )}
        </div>
      ),
    },
  ];

  if (best)
    sections.push({
      key: "investasi-saham",
      alone: true,
      node: (active) => (
        <div className="space-y-5">
          <Show active={active}>
            <p className={kicker}>{t("Saham paling kuat")}</p>
            <p className={big}>{best.symbol}</p>
            <p className={`mt-1 text-[14px] tabular-nums ${tone(best.pl)}`}>
              {signed(best.pl)} ({pctLabel(best.plPct)})
            </p>
          </Show>
          {worst && (
            <Show active={active} i={1}>
              <p className={`${line} border-t`}>
                <span className="text-on-surface-variant">{t("Paling lesu")}</span>
                <span className="text-right font-medium">
                  {worst.symbol}
                  <span className={`block text-[13px] font-normal tabular-nums ${tone(worst.pl)}`}>
                    {signed(worst.pl)} ({pctLabel(worst.plPct)})
                  </span>
                </span>
              </p>
            </Show>
          )}
        </div>
      ),
    });

  return sections;
}
