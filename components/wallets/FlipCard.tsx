"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { useT } from "@/components/I18n";
import { CARD_H } from "./WalletFace";

/**
 * A card that turns over on tap/Enter: `front` and `back` are stacked, the pair rotates 180° around the horizontal axis (a vertical flip)
 * (spring, no bounce) and each face hides its reverse side. `onFront` fires once the card has settled face up.
 */
export function FlipCard({
  front,
  back,
  flipped,
  onToggle,
  onFront,
  name,
}: {
  front: ReactNode;
  back: ReactNode;
  flipped: boolean;
  onToggle: () => void;
  onFront?: () => void;
  name: string;
}) {
  const t = useT();
  const reduce = useReducedMotion();
  const face = "absolute inset-0 [backface-visibility:hidden] [-webkit-backface-visibility:hidden]";
  return (
    <div style={{ perspective: 1100, height: CARD_H }}>
      <motion.div
        role="button"
        tabIndex={0}
        aria-pressed={flipped}
        aria-label={t(flipped ? "Balik kartu {name} ke depan" : "Balik kartu {name} untuk lihat sisi belakang", { name })}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return; // keys inside the card's own buttons stay theirs
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggle();
          }
        }}
        initial={false}
        animate={{ rotateX: flipped ? 180 : 0 }}
        whileTap={{ scale: 0.985 }}
        transition={reduce ? { duration: 0 } : { type: "spring", bounce: 0.12, duration: 0.75 }}
        onAnimationComplete={() => !flipped && onFront?.()}
        style={{ transformStyle: "preserve-3d" }}
        className="relative h-full cursor-pointer rounded-[16px] outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <div className={face} aria-hidden={flipped} inert={flipped}>
          {front}
        </div>
        <div className={face} aria-hidden={!flipped} inert={!flipped} style={{ transform: "rotateX(180deg)" }}>
          {back}
        </div>
      </motion.div>
    </div>
  );
}
