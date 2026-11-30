"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/components/I18n";
import type { CatSignals } from "./LuckyCat3D";

// three.js only loads in the browser, and only where the cat is shown.
const LuckyCat3D = dynamic(() => import("./LuckyCat3D"), { ssr: false, loading: () => null });

const LINES = ["Cuan!", "Hemat pangkal kaya!", "Nabung dulu, jajan nanti.", "Semangat cari cuan!", "Meong~", "Catat terus ya!"];
const noop = () => () => {};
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
  const signals = useRef<CatSignals>({ poke: 0, tantrum: 0, still: false, look: { x: 0, y: 0 } });
  const pokes = useRef<number[]>([]);
  const [visible, setVisible] = useState(false);
  // the bubble lives in <body> (fixed, above the cat) so the card around the cat can never clip it
  const [say, setSay] = useState<{ id: number; text: string; x: number; y: number } | null>(null);

  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  ); // <body> exists only on the client; keeps hydration identical
  signals.current.still = !!reduce;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // the eyes follow the mouse anywhere on the page, not only over the cat
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = box.current?.getBoundingClientRect();
      if (!r) return;
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      signals.current.look = { x: clamp((e.clientX - (r.left + r.width / 2)) / 350), y: clamp((e.clientY - (r.top + r.height * 0.4)) / 350) };
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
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
    const r = box.current!.getBoundingClientRect();
    const x = Math.min(Math.max(r.left + r.width / 2, 132), window.innerWidth - 132); // keep a 260px bubble on screen
    const at = { x, y: r.top + 6 };
    pokes.current = [...pokes.current.filter((p) => now - p < WINDOW_MS), now];
    signals.current.poke++;
    if (pokes.current.length >= PATIENCE) {
      pokes.current = [];
      signals.current.tantrum++;
      setSay({ id: now, text: t("Aduh geli! Udah dong 😾"), ...at });
    } else setSay({ id: now, text: t(LINES[Math.floor(Math.random() * LINES.length)]), ...at });
  };

  return (
    <div
      ref={box}
      role="button"
      tabIndex={0}
      data-cursor="dot"
      aria-label={t("Colek kucing TaMoney")}
      onClick={poke}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && poke(e as unknown as React.MouseEvent)}
      className={`relative cursor-pointer select-none ${className}`}
    >
      <LuckyCat3D signals={signals} running={visible} />
      {mounted &&
        createPortal(
          <AnimatePresence>
            {say && (
              <motion.span
                key={say.id}
                initial={{ opacity: 0, scale: 0.6, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.8, y: -6 }}
                transition={{ type: "spring", bounce: 0.35, duration: 0.4 }}
                style={{ left: say.x, top: say.y, originX: 0.5, originY: 1, translateX: "-50%", translateY: "-100%" }}
                className="pointer-events-none fixed z-[60] w-max max-w-[260px] rounded-[16px] bg-white px-3 py-1.5 text-center text-[13px] leading-snug font-bold text-[#101436] shadow-[0_8px_20px_-8px_rgb(0_0_0/0.45)]"
              >
                {say.text}
              </motion.span>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
