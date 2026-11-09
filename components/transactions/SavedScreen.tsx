"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { useT } from "@/components/I18n";
import { PiggyLoader } from "@/components/lottie/PiggyLoader";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import type { Saved } from "./QuickPicks";

const EASE = [0.4, 0, 0.2, 1] as const;
const KNOB = 52; // the slider knob the blue grows out of

/**
 * Result of a Catat: the blue of the knob (or Simpan button) zooms from where it was until it covers the screen,
 * then the amount shows. Fixed over everything (portaled by CatatFlow).
 */
export function SavedScreen({ result, onMore, onClose }: { result?: Saved; onMore: () => void; onClose: () => void }) {
  const t = useT();
  const reduce = useReducedMotion();
  // Where the blue starts and how far it must grow to reach the farthest corner (this only renders after a tap, on the client).
  const [grow] = useState(() => {
    const { x, y } = result?.origin ?? { x: innerWidth / 2, y: innerHeight * 0.85 };
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    return { x, y, r };
  });
  const pop = (delay: number) => ({
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { delay, type: "spring" as const, bounce: 0.2, duration: 0.5 },
  });

  return (
    <motion.div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 overflow-hidden text-white"
      initial={false}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <motion.div
        aria-hidden
        className="absolute rounded-full bg-primary"
        style={{ left: grow.x - grow.r, top: grow.y - grow.r, width: grow.r * 2, height: grow.r * 2 }}
        initial={reduce ? { opacity: 0 } : { scale: KNOB / 2 / grow.r }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: reduce ? 0.2 : 0.7, ease: EASE }}
      />
      <div className="relative mx-auto flex h-full w-full max-w-sm flex-col px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <motion.div {...pop(0.6)}>
            <PiggyLoader size={176} animation="dancing" />
          </motion.div>
          <motion.p {...pop(0.7)} className="text-[22px] font-bold tracking-[-0.01em]">
            {t("Transaksi berhasil ditambahkan")}
          </motion.p>
          {result && (
            <motion.div {...pop(0.85)} className="mt-6 w-full rounded-[20px] bg-white/15 px-5 py-5">
              <Money value={result.kind === "expense" ? -result.amount : result.amount} className="block text-[34px] font-bold tracking-[-0.02em]" />
              <p className="mt-2 flex items-center justify-center gap-1.5 text-[15px] text-white/80">
                <Icon name={result.icon} className="text-[17px]" /> {result.label}
              </p>
            </motion.div>
          )}
        </div>
        <motion.div {...pop(1)} className="space-y-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onMore}
            className="flex h-14 w-full items-center justify-center gap-1.5 rounded-full bg-white text-[17px] font-semibold text-primary"
          >
            <Icon name="add" className="text-[20px]" /> {t("Tambah lagi")}
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onClose}
            className="flex h-14 w-full items-center justify-center rounded-full bg-white/20 text-[17px] font-semibold"
          >
            {t("Tutup")}
          </motion.button>
        </motion.div>
      </div>
    </motion.div>
  );
}
