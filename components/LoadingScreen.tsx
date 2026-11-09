"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useT } from "@/components/I18n";
import { PiggyLoader } from "@/components/lottie/PiggyLoader";
import { PrefetchMenus } from "@/components/shell/PrefetchMenus";

const LINES = [
  "Tunggu, lagi diitung duitnya…",
  "Lagi nyari dompet kamu…",
  "Wah, duitnya banyak banget…",
  "Ngumpulin receh di bawah kasur…",
  "Ngerapihin struk belanjaan…",
  "Nanya kasir soal kembalian…",
  "Bentar, celengannya lagi dibuka…",
  "Hampir siap, tinggal dihitung ulang…",
];

const STEP_MS = 1100;

// The root loading screen hands over to the warmup one (shell/Warmup) a moment later: keep counting, don't restart at 1.
let startedAt = 0;
let lastSeen = 0;

/** The dancing piggy, a title, and playful lines appearing one by one (newest bright, older fading above). */
export function LoadingLines({
  title,
  lines,
  carryOver,
  hero,
}: {
  title: string;
  lines: string[];
  /** keep counting across a hand-over */
  carryOver?: boolean;
  /** the full-screen version: the piggy bank animation on top, everything centered */
  hero?: boolean;
}) {
  const t = useT();
  const [step, setStep] = useState(0);

  useEffect(() => {
    const from = carryOver && performance.now() - lastSeen <= 1000 ? startedAt : performance.now();
    if (carryOver) startedAt = from;
    const tick = () => setStep(Math.min(Math.floor((performance.now() - from) / STEP_MS), lines.length - 1));
    tick();
    const id = setInterval(tick, 200);
    return () => {
      clearInterval(id);
      if (carryOver) lastSeen = performance.now();
    };
  }, [carryOver, lines.length]);

  const shown = lines
    .slice(0, step + 1)
    .map((line, i) => ({ line, n: i + 1 }))
    .slice(-3);

  return (
    <div className={`w-full max-w-sm ${hero ? "flex flex-col items-center text-center" : ""}`}>
      {hero ? (
        <>
          <PiggyLoader />
          <p className="mt-2 text-[22px] font-semibold tracking-[-0.01em] text-on-surface">{title}</p>
        </>
      ) : (
        <div className="flex items-center gap-3">
          <PiggyLoader size={56} />
          <p className="text-[22px] font-semibold tracking-[-0.01em] text-on-surface">{title}</p>
        </div>
      )}
      {/* Fixed room for 3 lines, and the leaving line pops out of the flow: the block never changes height,
          so the title (centered with it) stays put as lines come and go. */}
      <ol
        className={`relative mt-6 flex h-[5.75rem] flex-col justify-start gap-3 font-[ui-monospace,_SFMono-Regular,_Menlo,_monospace] text-[15px] leading-[1.45] ${hero ? "w-full" : ""}`}
      >
        <AnimatePresence initial={false} mode="popLayout">
          {shown.map(({ line, n }, i) => {
            const age = shown.length - 1 - i; // 0 = newest
            return (
              <motion.li
                key={n}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: age === 0 ? 1 : age === 1 ? 0.6 : 0.35, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: "spring", bounce: 0, duration: 0.45 }}
                className={`flex gap-5 ${hero ? "justify-center" : ""}`}
              >
                <span className="w-4 text-right text-on-surface-variant tabular-nums">{n}</span>
                <span className="text-on-surface">{t(line)}</span>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
    </div>
  );
}

/**
 * First-load screen (app/loading.tsx): streams before any data, so Safari never sits on a blank page.
 * A new playful line appears every ~1s; the newest is bright, older ones fade out above it.
 */
export function LoadingScreen() {
  const t = useT();
  return (
    <div role="status" aria-live="polite" className="flex min-h-dvh items-center justify-center bg-surface px-6">
      {/* the animation below runs while every menu loads in the background */}
      <PrefetchMenus />
      <LoadingLines title={t("Menyiapkan TaMoney…")} lines={LINES} carryOver hero />
    </div>
  );
}
