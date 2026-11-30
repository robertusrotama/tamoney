"use client";

import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useEffect, useRef } from "react";
import { useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import type { PosUsage } from "@/lib/budget";

/** One muted tone per pos hue: [card, deep edge of the 3D object, light face of the 3D object]. Same order as POS_HUES in RencanaView. */
export const POS_TONES = [
  ["#5b7fb8", "#3c5a8c", "#9dbbe8"], // blue
  ["#6f9e7e", "#4a7459", "#a8d3b4"], // green
  ["#b98a62", "#8a6040", "#e6c19c"], // orange
  ["#8979bd", "#5f5192", "#c0b4ea"], // purple
  ["#bf7a90", "#8f5368", "#eab0c2"], // pink
  ["#5fa3ad", "#3d7882", "#9fd4dc"], // teal
  ["#7076bd", "#4b5192", "#aeb2ea"], // indigo
  ["#bd746e", "#8e4c47", "#eba7a2"], // red
] as const;
const DEPTH = 9;
/** Two periods of a wave across 200 units: shifting it by half its width (one tile) loops seamlessly. */
const WAVE = "M0 6 Q12.5 0 25 6 T50 6 T75 6 T100 6 T125 6 T150 6 T175 6 T200 6 V12 H0Z";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * The pos as a chunky 3D slab with its logo on the front face. Real CSS 3D: stacked layers give it thickness, and it tilts
 * toward the pointer. It spins in from the side and rises each time another pos is picked (nothing remounts).
 */
function Slab({ icon, tone }: { icon: string; tone: (typeof POS_TONES)[number] }) {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-1, 1], [26, 6]), { stiffness: 120, damping: 18 });
  const ry = useSpring(useTransform(mx, [-1, 1], [-34, -8]), { stiffness: 120, damping: 18 });
  const [, deep, light] = tone;
  const spin = useMotionValue(0);
  const rise = useMotionValue(1);
  useEffect(() => {
    spin.set(1);
    rise.set(0);
    const a = animate(spin, 0, { duration: 0.9, ease: EASE });
    const b = animate(rise, 1, { duration: 0.7, ease: EASE });
    return () => {
      a.stop();
      b.stop();
    };
  }, [icon, spin, rise]);
  const spinY = useTransform(spin, (v) => v * -98);
  const rotateY = useTransform([ry, spinY], ([a, b]: number[]) => a + b);
  const y = useTransform(rise, [0, 1], [24, 0]);
  const scale = useTransform(rise, [0, 1], [0.7, 1]);
  return (
    <motion.div
      aria-hidden
      className="absolute right-3 bottom-4 size-[88px] sm:right-6 sm:size-[132px]"
      style={{ perspective: 600, y, scale, opacity: rise }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
        my.set(((e.clientY - r.top) / r.height) * 2 - 1);
      }}
      onPointerLeave={() => {
        mx.set(0);
        my.set(0);
      }}
    >
      {/* soft ground shadow */}
      <span className="absolute inset-x-3 -bottom-3 h-4 rounded-full bg-black/25 blur-md" />
      <motion.div className="relative size-full" style={{ transformStyle: "preserve-3d", rotateX: rx, rotateY }}>
        {Array.from({ length: DEPTH }, (_, i) => (
          <span key={i} className="absolute inset-0 rounded-[30%]" style={{ background: deep, transform: `translateZ(${-(DEPTH - i) * 2.5}px)` }} />
        ))}
        <span
          className="absolute inset-0 flex items-center justify-center rounded-[30%]"
          style={{
            background: `linear-gradient(145deg, ${light}, ${tone[0]} 75%)`,
            transform: "translateZ(0.5px)",
            boxShadow: "inset 0 2px 0 rgb(255 255 255 / 0.55), inset 0 -6px 14px rgb(0 0 0 / 0.12)",
          }}
        >
          <Icon name={icon} filled className="text-[42px] text-white drop-shadow-[0_4px_6px_rgb(0_0_0/0.25)] sm:text-[64px]" />
        </span>
      </motion.div>
    </motion.div>
  );
}

/**
 * Over the limit: the glass is full and runs over. Drops fly off the surface and streaks of liquid run down from the top
 * edge, over and over. Skipped entirely when the user asked for less motion (the full, red-chipped card says it already).
 */
function Spill() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  const drops = [
    { x: "10%", s: 9, d: 0 },
    { x: "26%", s: 6, d: 0.9 },
    { x: "44%", s: 8, d: 1.6 },
    { x: "58%", s: 5, d: 0.4 },
    { x: "74%", s: 9, d: 1.2 },
    { x: "88%", s: 6, d: 2 },
  ];
  const streaks = [
    { x: "18%", w: 9, h: 96, d: 0.3 },
    { x: "52%", w: 7, h: 70, d: 1.4 },
    { x: "81%", w: 10, h: 110, d: 0.9 },
  ];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 text-white/[0.4]">
      {streaks.map((k) => (
        <motion.span
          key={k.x}
          className="absolute top-0 rounded-b-full bg-current"
          style={{ left: k.x, width: k.w, height: k.h, originY: 0 }}
          animate={{ scaleY: [0, 1, 1], opacity: [0, 0.9, 0] }}
          transition={{ duration: 2.8, ease: "easeIn", repeat: Infinity, delay: k.d, times: [0, 0.55, 1] }}
        />
      ))}
      {drops.map((d) => (
        <motion.span
          key={d.x}
          className="absolute top-1 rounded-full bg-current"
          style={{ left: d.x, width: d.s, height: d.s }}
          animate={{ y: [0, -26, 36], opacity: [0, 1, 0], scale: [0.6, 1, 0.8] }}
          transition={{ duration: 2.2, ease: "easeOut", repeat: Infinity, delay: d.d, times: [0, 0.35, 1] }}
        />
      ))}
    </div>
  );
}

/** White pill with a colored label, so it reads on every pos color: green = fine, orange = nearly out, red = over. */
const STATUS = {
  ok: { label: "Aman", icon: "check_circle", color: "#1a7f3c" },
  warn: { label: "Hampir habis", icon: "warning", color: "#b45309" },
  over: { label: "Melewati batas", icon: "error", color: "#c0262d" },
  saved: { label: "Tercapai", icon: "check_circle", color: "#1a7f3c" },
} as const;

/**
 * The picked pos, big: its own color, name, how much is used, and a 3D logo. Colors and the object ease to the next pos
 * when another one is clicked in the list.
 */
export function PosHero({ p, hue, note }: { p: PosUsage; hue: number; note?: string }) {
  const t = useT();
  const tone = POS_TONES[hue % POS_TONES.length];
  const fill = p.limit > 0 ? Math.min(1, Math.max(0, p.used) / p.limit) : p.used > 0 ? 1 : 0;
  // Picking another pos: the text rises in again and the liquid in the background settles at the new level (nothing remounts).
  const over = p.level === "over";
  const content = useRef<HTMLDivElement>(null);
  const level = useMotionValue(0);
  const height = useTransform(level, (v) => `${v * 100}%`);
  const first = useRef(true);
  useEffect(() => {
    const a = animate(level, fill, { duration: 1.3, ease: EASE, delay: first.current ? 0.1 : 0.15 });
    const b = content.current && !first.current ? animate(content.current, { opacity: [0, 1], y: [10, 0] }, { duration: 0.5, ease: EASE }) : null;
    first.current = false;
    return () => {
      a.stop();
      b?.stop();
    };
  }, [p.group.id, fill, level]);
  return (
    <motion.section
      className="relative isolate overflow-hidden rounded-[28px] p-5 text-white sm:p-6"
      initial={false}
      animate={{ backgroundColor: tone[0] }}
      transition={{ duration: 0.5, ease: EASE }}
    >
      {/* the liquid: fills from the bottom of the card to the share of the limit used; two waves drift on its surface */}
      {fill > 0 && (
        <motion.div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 text-white/[0.18]" style={{ height }}>
          <motion.svg
            viewBox="0 0 200 12"
            preserveAspectRatio="none"
            className={`absolute left-0 w-[200%] opacity-70 ${over ? "bottom-[calc(100%-14px)] h-5" : "bottom-[calc(100%-1px)] h-3.5"}`}
            animate={{ x: ["0%", "-50%"] }}
            transition={{ duration: 9, ease: "linear", repeat: Infinity }}
          >
            <path d={WAVE} fill="currentColor" />
          </motion.svg>
          <motion.svg
            viewBox="0 0 200 12"
            preserveAspectRatio="none"
            className={`absolute left-0 w-[200%] ${over ? "bottom-[calc(100%-12px)] h-6" : "bottom-[calc(100%-1px)] h-4"}`}
            animate={{ x: ["-50%", "0%"] }}
            transition={{ duration: 6, ease: "linear", repeat: Infinity }}
          >
            <path d={WAVE} fill="currentColor" />
          </motion.svg>
          <div className="size-full bg-current" />
        </motion.div>
      )}
      {over && <Spill />}
      {/* soft light blobs behind the object */}
      <span aria-hidden className="absolute -top-16 -right-10 -z-10 size-56 rounded-full bg-white/10" />
      <span aria-hidden className="absolute right-24 -bottom-24 -z-10 size-52 rounded-full bg-black/10" />

      <motion.div ref={content} className="flex min-h-[200px] flex-col justify-between gap-6">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 text-[28px] leading-[1.1] font-bold tracking-[-0.02em] sm:text-[32px]">{p.group.name}</h3>
          <span
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-white px-2.5 text-[13px] font-semibold"
            style={{ color: STATUS[p.level].color }}
          >
            <Icon name={STATUS[p.level].icon} className="text-[15px]" filled />
            {t(STATUS[p.level].label)}
          </span>
        </div>

        <div className="max-w-[calc(100%-6.5rem)] sm:max-w-[60%]">
          <p className="text-[13px] text-white/80">{t("Terpakai")}</p>
          <Money value={Math.max(0, p.used)} className="block text-[28px] leading-tight font-bold tracking-[-0.02em]" />
          <p className="mt-3 flex flex-wrap items-center gap-x-1.5 text-[13px] text-white/85 tabular-nums">
            <span>{t("dari")}</span>
            <Money value={p.limit} />
            <span aria-hidden>·</span>
            <span>
              {p.left >= 0 ? t("Sisa") : t("Lebih")} <Money value={Math.abs(p.left)} />
            </span>
          </p>
          {note && <p className="mt-1 text-[12px] leading-snug text-white/80">{note}</p>}
        </div>
      </motion.div>

      <Slab icon={p.group.icon} tone={tone} />
    </motion.section>
  );
}
