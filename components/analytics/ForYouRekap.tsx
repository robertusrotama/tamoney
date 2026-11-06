"use client";

import { motion } from "motion/react";
import type { useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { CountUp } from "@/components/wrapped/RekapMotion";
import { formatRupiah } from "@/lib/money";
import type { Wrapped } from "@/lib/wrapped";
import { Show, type ForYouSection } from "./ForYouCard";

type T = ReturnType<typeof useT>;

/** A label, its amount, and a bar that grows to its share of `max` when the page arrives. */
function Bar({ label, value, max, active, strong, i }: { label: string; value: number; max: number; active: boolean; strong?: boolean; i: number }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-4 text-[14px]">
        <span className={`truncate ${strong ? "font-medium" : "text-on-surface-variant"}`}>{label}</span>
        <span className="font-medium tabular-nums">{formatRupiah(value)}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-inset">
        <motion.div
          initial={false}
          animate={{ scaleX: active && max > 0 ? value / max : 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: active ? 0.15 + i * 0.12 : 0 }}
          className={`h-full origin-left rounded-full ${strong ? "bg-primary" : "bg-on-surface/25"}`}
        />
      </div>
    </div>
  );
}

const kicker = "text-[13px] text-on-surface-variant";
const big = "text-[32px] leading-[1.1] font-semibold tracking-[-0.03em]";

/**
 * Last month's rekap (the old Wrapped story) as pages of the For You card: money in against out and what was saved,
 * the biggest categories, the comparison with the month before, and a few facts. Nothing when the month has no transactions.
 */
export function rekapSections(data: Wrapped, t: T, locale: string): ForYouSection[] {
  if (data.txCount === 0) return [];
  const name = (ym: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...opts, timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));
  const day = (d: string) =>
    new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const pct = (x: number) => `${Math.round(Math.abs(x) * 100)}%`;
  const [y, m] = data.month.split("-").map(Number);
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const prevName = name(prev, { month: "long" });
  const line = "flex items-center justify-between border-t border-outline py-3 text-[14px] last:border-b";
  const top = data.top[0];

  const sections: ForYouSection[] = [
    {
      key: "rekap-saldo",
      alone: true,
      node: (active) => (
        <div className="space-y-5">
          <Show active={active}>
            <p className={kicker}>{data.saved >= 0 ? t("Kamu berhasil nabung") : t("Bulan ini tekor")}</p>
            <p className={big}>{active ? <CountUp value={Math.abs(data.saved)} /> : formatRupiah(Math.abs(data.saved))}</p>
            <p className="mt-1 text-[14px] text-on-surface-variant">
              {data.saved >= 0
                ? data.savedRate !== null && t("{x} dari pemasukanmu tidak terpakai. Mantap!", { x: pct(data.savedRate) })
                : t("Pengeluaran lebih besar dari pemasukan. Bulan depan pasti bisa!")}
            </p>
          </Show>
          <Show active={active} i={1} className="space-y-4">
            <Bar
              label={t("Uang masuk")}
              value={data.income}
              max={Math.max(data.income, data.expense)}
              active={active}
              strong={data.income >= data.expense}
              i={0}
            />
            <Bar
              label={t("Uang keluar")}
              value={data.expense}
              max={Math.max(data.income, data.expense)}
              active={active}
              strong={data.expense > data.income}
              i={1}
            />
            <p className={kicker}>{t("dari {n} transaksi", { n: data.txCount })}</p>
          </Show>
        </div>
      ),
    },
  ];

  if (top)
    sections.push({
      key: "rekap-kategori",
      alone: true,
      node: (active) => (
        <div className="space-y-5">
          <Show active={active}>
            <p className={kicker}>{t("Kategori paling boros")}</p>
            <p className={`${big} truncate`}>{top.name}</p>
            <p className="mt-1 text-[14px] text-on-surface-variant">{t("{x} dari pengeluaran", { x: pct(top.share) })}</p>
          </Show>
          <Show active={active} i={1} className="space-y-4">
            {data.top.map((c, i) => (
              <Bar key={c.name} label={`#${i + 1}  ${c.name}`} value={c.amount} max={top.amount} active={active} strong={i === 0} i={i} />
            ))}
          </Show>
        </div>
      ),
    });

  if (data.expenseDelta !== null) {
    const up = data.expenseDelta > 0;
    sections.push({
      key: "rekap-banding",
      alone: true,
      node: (active) => (
        <div className="space-y-5">
          <Show active={active}>
            <p className={kicker}>{t("Dibanding {month}", { month: prevName })}</p>
            <p className={`${big} flex items-center gap-2`}>
              <Icon name={up ? "north_east" : "south_west"} className={`text-[28px] ${up ? "text-negative" : "text-positive"}`} />
              {pct(data.expenseDelta!)}
            </p>
          </Show>
          <Show active={active} i={1} className="space-y-4">
            <Bar label={prevName} value={data.prevExpense} max={Math.max(data.prevExpense, data.expense)} active={active} i={0} />
            <Bar label={name(data.month, { month: "long" })} value={data.expense} max={Math.max(data.prevExpense, data.expense)} active={active} strong i={1} />
          </Show>
          <Show active={active} i={2}>
            <p className="text-[14px] text-on-surface-variant">
              {up
                ? t("Pengeluaranmu naik dari {from} jadi {to}.", { from: formatRupiah(data.prevExpense), to: formatRupiah(data.expense) })
                : t("Pengeluaranmu turun dari {from} jadi {to}. Keren!", { from: formatRupiah(data.prevExpense), to: formatRupiah(data.expense) })}
              {data.biggestRise && ` ${t("Paling naik")}: ${data.biggestRise.name} +${formatRupiah(data.biggestRise.diff)}.`}
            </p>
          </Show>
        </div>
      ),
    });
  }

  sections.push({
    key: "rekap-fakta",
    alone: true,
    node: (active) => (
      <div>
        <Show active={active}>
          <p className={`${kicker} mb-2`}>{t("Fakta seru")}</p>
        </Show>
        {data.topDay && (
          <Show active={active} i={1}>
            <p className={line}>
              <span className="text-on-surface-variant">{t("Hari paling boros")}</span>
              <span className="text-right font-medium">
                {day(data.topDay.date)}
                <span className="block text-[13px] font-normal text-on-surface-variant tabular-nums">{formatRupiah(data.topDay.amount)}</span>
              </span>
            </p>
          </Show>
        )}
        {data.biggestTx && (
          <Show active={active} i={2}>
            <p className={line}>
              <span className="text-on-surface-variant">{t("Belanja terbesar")}</span>
              <span className="min-w-0 pl-4 text-right font-medium">
                <span className="block truncate">{data.biggestTx.label || formatRupiah(data.biggestTx.amount)}</span>
                {data.biggestTx.label && (
                  <span className="block text-[13px] font-normal text-on-surface-variant tabular-nums">{formatRupiah(data.biggestTx.amount)}</span>
                )}
              </span>
            </p>
          </Show>
        )}
        <Show active={active} i={3}>
          <p className={line}>
            <span className="text-on-surface-variant">{t("Rata-rata per hari")}</span>
            <span className="font-medium tabular-nums">{active ? <CountUp value={data.perDay} /> : formatRupiah(data.perDay)}</span>
          </p>
        </Show>
      </div>
    ),
  });

  return sections;
}
