"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useT } from "@/components/I18n";
import type { MonthlyPoint } from "@/lib/dashboard";
import { formatRupiah } from "@/lib/money";

const shortMonth = (ym: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));

const compactRp = (v: number) => {
  const abs = Math.abs(v);
  if (abs >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, "")}jt`;
  if (abs >= 1_000) return `${Math.round(v / 1_000)}rb`;
  return String(v);
};

/** Monthly income vs expense bar chart answering how this period compares to recent months. */
export function CashflowChart({ data, locale }: { data: MonthlyPoint[]; locale: string }) {
  const t = useT();
  const [range, setRange] = useState<6 | 12>(6);
  const shown = data.slice(-range).map((d) => ({ ...d, label: shortMonth(d.month, locale) }));
  const hasAny = shown.some((d) => d.income > 0 || d.expense > 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-4 text-[13px] text-on-surface-variant">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-positive" aria-hidden="true" />
            {t("Pemasukan")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-on-surface/75" aria-hidden="true" />
            {t("Pengeluaran")}
          </span>
        </div>
        <div role="group" aria-label={t("Rentang grafik")} className="flex items-center gap-0.5 rounded-full bg-inset p-0.5 text-[12px] font-medium">
          {([6, 12] as const).map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={range === n}
              onClick={() => setRange(n)}
              className={`h-7 rounded-full px-3 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
                range === n ? "bg-card text-on-surface" : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {t("{n} bulan", { n })}
            </button>
          ))}
        </div>
      </div>

      {!hasAny ? (
        <p className="py-10 text-center text-[14px] text-on-surface-variant">
          {t("Belum ada transaksi pemasukan atau pengeluaran pada rentang ini.")}
        </p>
      ) : (
        <div className="h-[196px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={shown} barGap={4} margin={{ top: 6, right: 4, left: -18, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--c-separator)" strokeDasharray="3 3" opacity={0.5} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--c-label-2)", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tickFormatter={compactRp}
                tick={{ fill: "var(--c-label-2)", fontSize: 11 }}
                width={52}
              />
              <Tooltip
                cursor={{ fill: "var(--c-fill)" }}
                formatter={(value, name) => [formatRupiah(Number(value)), name === "income" ? t("Pemasukan") : t("Pengeluaran")]}
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid var(--c-separator)",
                  fontSize: 13,
                  fontVariantNumeric: "tabular-nums",
                  background: "var(--c-card)",
                  color: "var(--c-label)",
                  boxShadow: "0 10px 30px -8px rgb(0 0 0 / 0.22)",
                }}
                labelStyle={{ color: "var(--c-label-2)", marginBottom: 4 }}
              />
              <Bar dataKey="income" fill="var(--c-positive)" radius={[5, 5, 0, 0]} maxBarSize={22} animationDuration={450} />
              <Bar dataKey="expense" fill="var(--c-label)" fillOpacity={0.78} radius={[5, 5, 0, 0]} maxBarSize={22} animationDuration={450} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
