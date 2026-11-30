"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import type { CatSignals } from "@/components/pet/LuckyCat3D";
import { formatRupiah } from "@/lib/money";

// Motion for the rekap story, after the motion-graphics pack: one thing moves per beat, real figures only,
// no glow or bounce. Every piece restarts when its slide mounts.

const EASE = [0.16, 1, 0.3, 1] as const;

/** Rupiah counting up from 0. */
export function CountUp({ value, className = "", delay = 0 }: { value: number; className?: string; delay?: number }) {
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => formatRupiah(Math.round(v)));
  useEffect(() => {
    const c = animate(mv, value, { duration: 1.4, ease: EASE, delay });
    return () => c.stop();
  }, [mv, value, delay]);
  return <motion.span className={`tabular-nums ${className}`}>{text}</motion.span>;
}

/** Seeded random so the particle field is the same every time. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * milestone-reveal: points drift like a night sky, then pull into the figure with a long staggered ease,
 * a thin accent line draws under it, and the number shimmers while held. Reduce Motion shows the held frame.
 */
export function ParticleNumber({ text, accent = "#ffd25a", className = "" }: { text: string; accent?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current!;
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.scale(dpr, dpr);

    // the figure's shape: draw it offscreen, sample its filled pixels as targets
    const off = document.createElement("canvas");
    off.width = W;
    off.height = H;
    const o = off.getContext("2d", { willReadFrequently: true })!;
    const family = getComputedStyle(canvas).fontFamily;
    let size = H * 0.72;
    o.font = `900 ${size}px ${family}`;
    while (o.measureText(text).width > W * 0.97 && size > 12) o.font = `900 ${(size -= 2)}px ${family}`;
    o.textBaseline = "middle";
    o.fillStyle = "#fff";
    o.fillText(text, 0, H * 0.46);
    const px = o.getImageData(0, 0, W, H).data;
    const step = Math.max(2, Math.round(size / 30));
    const targets: [number, number][] = [];
    for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) if (px[(y * W + x) * 4 + 3] > 140) targets.push([x, y]);
    const textWidth = o.measureText(text).width;

    const rand = rng(1234);
    const pick = targets.length > 2200 ? targets.filter((_, i) => i % Math.ceil(targets.length / 2200) === 0) : targets;
    const ps = [
      ...pick.map(([tx, ty]) => ({ sx: rand() * W, sy: rand() * H, tx, ty, d: rand(), star: false, ph: rand() * 6.28 })),
      ...Array.from({ length: 260 }, () => ({ sx: rand() * W, sy: rand() * H, tx: 0, ty: 0, d: rand(), star: true, ph: rand() * 6.28 })),
    ];

    const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
    const t0 = performance.now();
    let raf = 0;
    const frame = () => {
      const t = reduce ? 10 : (performance.now() - t0) / 1000;
      ctx.clearRect(0, 0, W, H);
      for (const p of ps) {
        const driftX = Math.sin(t * 0.6 + p.ph) * 6;
        const driftY = Math.cos(t * 0.5 + p.ph) * 6;
        if (p.star) {
          ctx.globalAlpha = 0.18 + 0.18 * Math.sin(t * 2 + p.ph);
          ctx.fillStyle = "#fff";
          ctx.fillRect(p.sx + driftX, p.sy + driftY, 1.5, 1.5);
          continue;
        }
        const k = Math.min(1, Math.max(0, (t - 0.4 - p.d * 1.1) / 1.6)); // gravity, staggered — not a snap
        const e = ease(k);
        const x = (p.sx + driftX) * (1 - e) + p.tx * e;
        const y = (p.sy + driftY) * (1 - e) + p.ty * e;
        ctx.globalAlpha = 0.45 + 0.55 * e - (e === 1 ? 0.12 * (0.5 + 0.5 * Math.sin(t * 3 + p.ph)) : 0); // shimmer once held
        ctx.fillStyle = "#fff";
        ctx.fillRect(x, y, step * 0.95, step * 0.95);
      }
      // accent line draws left → right once the figure has formed
      const line = Math.min(1, Math.max(0, (t - 3.1) / 0.9));
      ctx.globalAlpha = 1;
      ctx.fillStyle = accent;
      ctx.fillRect(0, H * 0.46 + size * 0.48, textWidth * ease(line), 3);
      if (!reduce && t < 30) raf = requestAnimationFrame(frame);
    };
    frame();
    return () => cancelAnimationFrame(raf);
  }, [text, accent, reduce]);

  return <canvas ref={ref} aria-label={text} role="img" className={`block w-full ${className}`} />;
}

/** animated-chart: bars grow from zero one after another while their figures count up. */
export function GrowBars({ rows }: { rows: { label: string; value: number; strong?: boolean }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="space-y-5">
      {rows.map((r, i) => (
        <div key={r.label}>
          <div className="mb-1.5 flex items-baseline justify-between gap-4">
            <span className={`truncate ${r.strong ? "text-[22px] font-extrabold" : "text-[17px] font-semibold text-white/85"}`}>{r.label}</span>
            <CountUp value={r.value} delay={0.2 + i * 0.18} className={r.strong ? "text-[22px] font-extrabold" : "text-[17px] font-semibold"} />
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-white/15">
            <motion.div
              className={`h-full rounded-full ${r.strong ? "bg-white" : "bg-white/60"}`}
              style={{ originX: 0, width: `${(r.value / max) * 100}%` }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 1.3, ease: EASE, delay: 0.2 + i * 0.18 }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Last month vs this month: the left bar stands still, this month's bar moves from last month's height to its own. */
export function CompareBars({ before, after, beforeLabel, afterLabel }: { before: number; after: number; beforeLabel: string; afterLabel: string }) {
  const max = Math.max(1, before, after);
  const H = 180;
  const hb = Math.max(6, (before / max) * H);
  const ha = Math.max(6, (after / max) * H);
  return (
    <div className="flex items-end gap-6" style={{ height: H + 56 }}>
      {[
        { label: beforeLabel, value: before, h: hb, from: hb, dim: true },
        { label: afterLabel, value: after, h: ha, from: hb, dim: false },
      ].map((b) => (
        <div key={b.label} className="flex flex-1 flex-col items-center gap-2">
          <span className="text-[15px] font-semibold tabular-nums">{formatRupiah(b.value)}</span>
          <motion.div
            className={`w-full max-w-[120px] rounded-t-[14px] ${b.dim ? "bg-white/35" : "bg-white"}`}
            initial={{ height: b.from }}
            animate={{ height: b.h }}
            transition={{ duration: 1.6, ease: EASE, delay: 0.5 }}
          />
          <span className="text-[14px] font-medium text-white/80">{b.label}</span>
        </div>
      ))}
    </div>
  );
}

// the lucky cat, only loaded on the slides that show it
const LuckyCat3D = dynamic(() => import("@/components/pet/LuckyCat3D"), { ssr: false, loading: () => null });

/** The 3D lucky cat for the story: beckons, and celebrates with a coin burst every few seconds. */
export function RekapCat({ className = "", every = 2.6 }: { className?: string; every?: number }) {
  const signals = useRef<CatSignals>({ poke: 0, tantrum: 0, still: false, look: { x: 0, y: 0 } });
  const reduce = useReducedMotion();
  useEffect(() => {
    signals.current.still = !!reduce;
    if (reduce) return;
    const first = setTimeout(() => signals.current.poke++, 700);
    const id = setInterval(() => signals.current.poke++, every * 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [every, reduce]);
  return (
    <div className={className}>
      <LuckyCat3D signals={signals} running />
    </div>
  );
}
