"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/I18n";
import type { CatSignals } from "./LuckyCat3D";

// three.js only loads in the browser, and only where the cat is shown.
const LuckyCat3D = dynamic(() => import("./LuckyCat3D"), { ssr: false, loading: () => null });

const LINES = ["Cuan! 💰", "Hemat pangkal kaya!", "Nabung dulu, jajan nanti.", "Semangat cari cuan!", "Meong~ 🐾", "Catat terus ya!"];
const PATIENCE = 5; // pokes within WINDOW_MS before it gets grumpy
const WINDOW_MS = 2500;

/**
 * The TaMoney lucky cat as a little pet (after feral-blob): it idles and beckons, follows the pointer,
 * and when poked it squashes, pumps its arm and throws coins; poke it too often and it throws a tantrum.
 * Clicks never reach a surrounding link. Rendering pauses off-screen; Reduce Motion keeps it still until poked.
 */
export function CatPet({ className = "" }: { className?: string }) {
  const t = useT();
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const signals = useRef<CatSignals>({ poke: 0, tantrum: 0, still: false });
  const pokes = useRef<number[]>([]);
  const [visible, setVisible] = useState(false);
  const [say, setSay] = useState<{ id: number; text: string } | null>(null);

  signals.current.still = !!reduce;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!say) return;
    const id = setTimeout(() => setSay(null), 1800);
    return () => clearTimeout(id);
  }, [say]);

  const poke = (e: React.MouseEvent) => {
    e.preventDefault(); // inside the rekap card's link: a poke is not a navigation
    e.stopPropagation();
    const now = Date.now();
    pokes.current = [...pokes.current.filter((p) => now - p < WINDOW_MS), now];
    signals.current.poke++;
    if (pokes.current.length >= PATIENCE) {
      pokes.current = [];
      signals.current.tantrum++;
      setSay({ id: now, text: t("Aduh geli! Udah dong 😾") });
    } else setSay({ id: now, text: t(LINES[Math.floor(Math.random() * LINES.length)]) });
  };

  return (
    <div
      ref={box}
      role="button"
      tabIndex={0}
      aria-label={t("Colek kucing TaMoney")}
      onClick={poke}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && poke(e as unknown as React.MouseEvent)}
      className={`relative cursor-pointer select-none ${className}`}
    >
      <LuckyCat3D signals={signals} running={visible} />
      <AnimatePresence>
        {say && (
          <motion.span
            key={say.id}
            initial={{ opacity: 0, scale: 0.6, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: -6 }}
            transition={{ type: "spring", bounce: 0.35, duration: 0.4 }}
            style={{ originX: 0.5, originY: 1 }}
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 rounded-full bg-white px-3 py-1 text-[13px] font-bold whitespace-nowrap text-[#101436] shadow-[0_6px_16px_-6px_rgb(0_0_0/0.4)]"
          >
            {say.text}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
