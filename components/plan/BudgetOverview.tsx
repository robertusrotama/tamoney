"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useT } from "@/components/I18n";
import { IconButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { CARD_COLORS } from "@/components/wallets/style";
import {
  arcPath,
  buildGaugeSegments,
  filledTicks,
  GAUGE_CX,
  GAUGE_CY,
  GAUGE_R,
  GAUGE_STROKE,
} from "@/lib/budget-gauge";
import { formatRupiah } from "@/lib/money";
import type { BudgetData } from "./RencanaView";

/** Same hue order as PosHero's POS_TONES; over-limit pos turn red. */
const POS_HUES = ["blue", "green", "orange", "purple", "pink", "teal", "indigo", "red"] as const;
const TRACK_PATH = arcPath(-180, 0);
const TICKS = 36;

export function BudgetOverview({
  budget,
  activePosId,
  onPick,
  actions,
}: {
  budget: BudgetData;
  activePosId: string | null;
  onPick: (id: string) => void;
  actions?: ReactNode;
}) {
  const t = useT();
  const router = useRouter();
  const gaugeRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<{ idx: number; x: number; y: number } | null>(null);

  const items = useMemo(
    () =>
      budget.pos.map((p, i) => {
        const hue = p.level === "over" ? "red" : POS_HUES[i % POS_HUES.length];
        return {
          p,
          color: CARD_COLORS[hue][0],
        };
      }),
    [budget.pos],
  );

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => Math.max(0, b.p.used) - Math.max(0, a.p.used)),
    [items],
  );

  const segments = useMemo(
    () =>
      buildGaugeSegments(
        items.map(({ p, color }) => ({
          id: p.group.id,
          name: p.group.name,
          used: p.used,
          color,
        })),
        t("Lainnya"),
      ),
    [items, t],
  );

  const gaugeTotal = useMemo(() => segments.reduce((s, x) => s + x.used, 0), [segments]);
  const hoveredSeg = hover ? segments[hover.idx] ?? null : null;

  const setSegmentHover = (idx: number, clientX?: number, clientY?: number) => {
    const svg = gaugeRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (clientX !== undefined && clientY !== undefined) {
      setHover({
        idx,
        x: Math.min(rect.width - 44, Math.max(44, clientX - rect.left)),
        y: Math.max(12, clientY - rect.top),
      });
      return;
    }
    const seg = segments[idx];
    if (!seg) return;
    const mid = (((seg.startDeg + seg.endDeg) / 2) * Math.PI) / 180;
    setHover({
      idx,
      x: ((GAUGE_CX + GAUGE_R * Math.cos(mid)) / 240) * rect.width,
      y: ((GAUGE_CY + GAUGE_R * Math.sin(mid)) / 120) * rect.height,
    });
  };

  const total = budget.salary + budget.topup;
  const pct = total > 0 ? Math.max(0, Math.round((budget.spent / total) * 100)) : budget.spent > 0 ? 100 : 0;
  const isOver = pct >= 100 || budget.leftover < 0;
  const isWarn = !isOver && pct >= 80;
  const pctClass = isOver ? "font-medium text-negative" : isWarn ? "font-medium text-warning" : "";

  // periodOptions run newest first: the next index is the month before.
  const at = budget.periodOptions.findIndex((o) => o.value === budget.month);
  const go = (i: number) => router.push(`/rencana?tab=budget&periode=${budget.periodOptions[i].value}`);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Header: month title + pagination + edit/delete aligned on one row */}
      <div className="flex shrink-0 items-center gap-1 px-0.5">
        <h3 className="font-display min-w-0 truncate pr-1 text-[19px] leading-tight sm:text-[21px]">
          {budget.monthLabel}
        </h3>
        <IconButton
          className="size-7!"
          aria-label={t("Bulan sebelumnya")}
          disabled={at < 0 || at >= budget.periodOptions.length - 1}
          onClick={() => go(at + 1)}
        >
          <Icon name="chevron_left" className="text-[18px]" />
        </IconButton>
        <IconButton
          className="size-7!"
          aria-label={t("Bulan berikutnya")}
          disabled={at <= 0}
          onClick={() => go(at - 1)}
        >
          <Icon name="chevron_right" className="text-[18px]" />
        </IconButton>
        {actions && <div className="ml-auto flex shrink-0 items-center gap-1">{actions}</div>}
      </div>

      {/* Top: 180° segmented arc gauge + leftover + pie-chart hover tooltip */}
      <div className="flex shrink-0 flex-col items-center">
        <div className="relative h-[120px] w-[240px]">
          <div className="grid place-items-center">
            <svg
              ref={gaugeRef}
              viewBox="0 0 240 120"
              className="col-start-1 row-start-1 block h-[120px] w-[240px]"
              onPointerLeave={() => setHover(null)}
            >
              {segments.length === 0 ? (
                <path
                  d={TRACK_PATH}
                  fill="none"
                  strokeWidth={GAUGE_STROKE}
                  strokeLinecap="round"
                  className="stroke-surface-dim"
                />
              ) : (
                segments.map((seg, idx) => {
                  const isHovered = hover?.idx === idx;
                  const dimmed = hover !== null && !isHovered;
                  return (
                    <g key={seg.id ?? "__others__"}>
                      <motion.path
                        d={seg.path}
                        fill="none"
                        stroke={seg.color}
                        strokeLinecap="round"
                        initial={{ pathLength: 0, opacity: 0.4, strokeWidth: GAUGE_STROKE }}
                        animate={{
                          pathLength: 1,
                          opacity: dimmed ? 0.35 : 1,
                          strokeWidth: isHovered ? GAUGE_STROKE + 3 : GAUGE_STROKE,
                        }}
                        transition={{ type: "spring", bounce: 0, duration: 0.45 }}
                      />
                      {/* Wider invisible hit path so hovering thin segments never flickers */}
                      <path
                        d={seg.path}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={24}
                        strokeLinecap="round"
                        role={seg.id ? "button" : undefined}
                        tabIndex={seg.id ? 0 : undefined}
                        aria-label={seg.id ? `${seg.name} — ${formatRupiah(seg.used)}` : undefined}
                        className={seg.id ? "cursor-pointer outline-none" : "cursor-default outline-none"}
                        onPointerEnter={(e) => setSegmentHover(idx, e.clientX, e.clientY)}
                        onPointerMove={(e) => setSegmentHover(idx, e.clientX, e.clientY)}
                        onFocus={() => setSegmentHover(idx)}
                        onBlur={() => setHover(null)}
                        onClick={seg.id ? () => onPick(seg.id!) : undefined}
                        onKeyDown={
                          seg.id
                            ? (e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  onPick(seg.id!);
                                }
                              }
                            : undefined
                        }
                      />
                    </g>
                  );
                })
              )}
            </svg>

            <div className="pointer-events-none col-start-1 row-start-1 flex flex-col items-center pt-10 text-center">
              <span className="text-[11px] leading-none text-on-surface-variant">{t("Sisa")}</span>
              <Money
                value={budget.leftover}
                className={`mt-1 font-display text-[22px] leading-none whitespace-nowrap sm:text-[24px] ${
                  budget.leftover < 0 ? "text-negative" : ""
                }`}
              />
            </div>
          </div>

          <AnimatePresence>
            {hover && hoveredSeg && (
              <motion.div
                key={hoveredSeg.id ?? "__others__"}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ type: "spring", bounce: 0, duration: 0.18 }}
                style={{
                  left: hover.x,
                  top: hover.y,
                  transform: `translate(${hover.x < 80 ? "0%" : hover.x > 160 ? "-100%" : "-50%"}, -115%)`,
                }}
                className="pointer-events-none absolute z-20 flex items-center gap-2 rounded-[16px] bg-card px-3.5 py-2 text-[13px] whitespace-nowrap text-on-surface shadow-pop tabular-nums"
              >
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: hoveredSeg.color }}
                />
                <span className="font-medium text-on-surface-variant">{hoveredSeg.name}</span>
                <span className="font-semibold">{formatRupiah(hoveredSeg.used)}</span>
                {gaugeTotal > 0 && (
                  <span className="text-[12px] text-on-surface-variant">
                    {Math.round((hoveredSeg.used / gaugeTotal) * 100)}%
                  </span>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <p className="mt-1 flex flex-wrap items-center justify-center gap-x-1.5 text-[12px] text-on-surface-variant tabular-nums">
          <span>
            {t("dari")} <Money value={total} className="font-medium text-on-surface" />
          </span>
          <span aria-hidden="true">·</span>
          <span className={pctClass}>{t("{pct}% terpakai", { pct })}</span>
        </p>

        {!budget.running && budget.leftover > 0 && (
          <Link
            href="/rencana?tab=goals"
            className="mt-2 inline-flex items-center gap-1 rounded-full bg-positive-container px-3 py-1 text-[12px] font-medium text-positive hover:brightness-95 dark:hover:brightness-125"
          >
            <span>{t("pindahkan ke goal")}</span>
            <Icon name="chevron_right" className="text-[14px]" />
          </Link>
        )}
      </div>

      {/* Bottom: chips on mobile (icon + category title only) -> full segmented-bar cards on desktop */}
      <div className="-mx-1 flex flex-row gap-2 overflow-x-auto px-1 py-0.5 md:min-h-0 md:flex-1 md:flex-col md:gap-2.5 md:overflow-x-visible md:overflow-y-auto">
        {sortedItems.map(({ p, color }) => {
          const active = p.group.id === activePosId;
          const filled = filledTicks(p.pct, TICKS);
          const pctTone =
            p.level === "over"
              ? "text-negative font-semibold"
              : p.level === "warn"
                ? "text-warning font-semibold"
                : "text-on-surface-variant";

          return (
            <motion.button
              key={p.group.id}
              type="button"
              onClick={() => onPick(p.group.id)}
              aria-pressed={active}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", bounce: 0, duration: 0.25 }}
              data-cursor="block"
              className={`shrink-0 max-md:rounded-full px-3.5 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary md:w-full md:shrink md:rounded-[16px] md:px-3.5 md:py-3 ${
                active
                  ? "ring-2 ring-primary/60 bg-primary-container/25"
                  : "bg-inset hover:brightness-95 dark:hover:brightness-125"
              }`}
            >
              <div className="flex items-center gap-2 md:gap-3">
                <span
                  className="flex size-6 shrink-0 items-center justify-center rounded-full bg-card md:size-9"
                  style={{ color }}
                >
                  <Icon name={p.group.icon} className="text-[14px] md:text-[18px]" filled />
                </span>
                <span className="text-[14px] font-semibold whitespace-nowrap md:min-w-0 md:flex-1 md:truncate md:text-[15px]">
                  {p.group.name}
                </span>
                <span className="hidden shrink-0 text-right tabular-nums md:block">
                  <span className={`block text-[12px] leading-tight ${pctTone}`}>{p.pct}%</span>
                  <Money value={p.used} className="block text-[15px] font-semibold leading-tight" />
                </span>
              </div>

              <div aria-hidden="true" className="mt-2.5 hidden items-center gap-[4px] md:flex">
                {Array.from({ length: TICKS }, (_, k) => (
                  <span
                    key={k}
                    className={`h-[14px] flex-1 rounded-full ${k < filled ? "" : "bg-on-surface/10"}`}
                    style={k < filled ? { backgroundColor: color } : undefined}
                  />
                ))}
              </div>
            </motion.button>
          );
        })}

        {budget.unassigned > 0 && (
          <Link
            href="/pengaturan?tab=budget"
            className="flex shrink-0 items-center gap-2 max-md:rounded-full bg-primary-container/40 px-3.5 py-2 text-primary hover:brightness-95 md:w-full md:shrink md:gap-3 md:rounded-[16px] md:px-3.5 md:py-3 dark:hover:brightness-125"
          >
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-card text-primary md:size-9">
              <Icon name="help" className="text-[14px] md:text-[18px]" filled />
            </span>
            <span className="text-[14px] font-semibold whitespace-nowrap md:min-w-0 md:flex-1 md:truncate md:text-[15px]">
              {t("Belum masuk pos")}
            </span>
            <Money value={budget.unassigned} className="hidden text-[15px] font-semibold md:block" />
            <Icon name="chevron_right" className="hidden text-[18px] md:block" />
          </Link>
        )}
      </div>
    </div>
  );
}
