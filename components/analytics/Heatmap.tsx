"use client";

import { useLayoutEffect, useRef } from "react";
import { useLocale, useT } from "@/components/I18n";
import { Card } from "@/components/ui/EmptyState";
import { heatLevel, HEAT_MONTHS, monthBlocks, type DailyTotals } from "@/lib/heatmap";
import { formatRupiah } from "@/lib/money";
import type { Period } from "@/lib/period";
import { usePeriodGo } from "./Period";

// Share of the primary colour per level; level 0 (no activity) is a faint neutral square.
const SHADE = [0, 26, 46, 70, 100];
const CELL = "size-7 rounded-[8px]";

/**
 * Calendar heatmap, one block per month (Monday-first weeks, weekday names on the right), newest on the right.
 * It scrolls sideways through the last year; tapping a day shows that day, tapping a month name shows that month.
 */
export function Heatmap({ totals, kind, period, today }: { totals: DailyTotals; kind: "expense" | "income"; period: Period; today: string }) {
  const t = useT();
  const locale = useLocale();
  const go = usePeriodGo();
  const scroller = useRef<HTMLDivElement>(null);
  const data = totals[kind];
  const months = monthBlocks(today, HEAT_MONTHS);
  const max = Math.max(0, ...months.flatMap((m) => m.weeks.flat()).map((d) => (d ? (data[d] ?? 0) : 0)));
  const anchor = (period.end < today ? period.end : today).slice(0, 7); // the month to bring into view
  const short = period.kind !== "bulan" && period.kind !== "tahun" && period.end >= period.start && period.end <= addDaysStr(period.start, 30);

  // Open on the month being looked at (newest by default), not at the far left.
  useLayoutEffect(() => {
    const el = scroller.current;
    const target = el?.querySelector<HTMLElement>("[data-anchor]");
    if (el && target) el.scrollLeft = target.offsetLeft - (el.clientWidth - target.offsetWidth) / 2;
  }, []);

  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const monthName = (m: string) => new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 10, 2 + i))),
  ); // 2 Nov 2026 is a Monday

  return (
    <Card className="space-y-2.5">
      <p className="px-0.5 text-[13px] text-on-surface-variant">
        {t(kind === "expense" ? "Pengeluaran per hari" : "Pemasukan per hari")} · {t("geser untuk bulan sebelumnya")}
      </p>
      <div className="flex items-start gap-3">
        <div
          ref={scroller}
          className="relative min-w-0 flex-1 overflow-x-auto overscroll-x-contain [mask-image:linear-gradient(to_right,transparent,black_20px,black_calc(100%-8px),transparent)]"
        >
          <div className="flex w-max gap-6 px-4">
            {months.map((m) => {
              const current = period.kind === "bulan" && period.start.startsWith(m.month);
              return (
                <div key={m.month} data-anchor={m.month === anchor ? "" : undefined}>
                  <button
                    type="button"
                    onClick={() => go({ p: "bulan", d: `${m.month}-01` })}
                    aria-label={t("Lihat bulan {x}", { x: monthName(m.month) })}
                    className={`mb-1.5 h-6 text-[15px] font-semibold tracking-[0.02em] uppercase ${current ? "text-on-surface" : "text-on-surface-variant/70"}`}
                  >
                    {monthName(m.month)}
                  </button>
                  <div className="flex gap-1">
                    {m.weeks.map((week, wi) => (
                      <div key={wi} className="flex flex-col gap-1">
                        {week.map((d, di) => {
                          if (!d) return <span key={di} className={CELL} aria-hidden />;
                          if (d > today) return <span key={d} className={`${CELL} ring-1 ring-on-surface/12 ring-inset`} aria-hidden />;
                          const amount = data[d] ?? 0;
                          const level = heatLevel(amount, max);
                          const label = `${day.format(new Date(`${d}T00:00:00Z`))}: ${formatRupiah(amount)}`;
                          return (
                            <button
                              key={d}
                              type="button"
                              title={label}
                              aria-label={label}
                              aria-pressed={short && d >= period.start && d <= period.end}
                              onClick={() => go({ p: "rentang", dari: d, sampai: d })}
                              className={`${CELL} flex items-center justify-center active:scale-90 ${
                                short && d >= period.start && d <= period.end ? "ring-2 ring-on-surface" : ""
                              }`}
                              style={{
                                backgroundColor: level
                                  ? `color-mix(in srgb, var(--c-primary) ${SHADE[level]}%, transparent)`
                                  : "color-mix(in srgb, var(--c-label) 7%, transparent)",
                              }}
                            >
                              {d === today && <span className="size-1.5 rounded-full bg-on-surface" />}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-1 pt-[30px]" aria-hidden>
          {weekdays.map((w) => (
            <span key={w} className="flex h-7 items-center text-[15px] text-on-surface-variant">
              {w}
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}

function addDaysStr(d: string, n: number) {
  return new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);
}
