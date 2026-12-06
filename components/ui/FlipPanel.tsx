"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode, Ref } from "react";
import { useT } from "@/components/I18n";
import { IconButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

/**
 * A card that turns over vertically (like a wallet card): `front` is its content, the back is `back` under a title and a
 * close button. Desktop only: on a phone it is just the front (the form opens as a dialog there). The face that is
 * turned away is `inert`, and goes transparent as the card passes edge-on: `backface-visibility` alone does not hide
 * children that have layers of their own (cards with a z-index or a tap transform) in every browser (Safari). Give it a height (a flex-1 column slot, or a fixed one on a phone) and both faces fill it.
 */
export function FlipPanel({
  flipped,
  front,
  back,
  title,
  onClose,
  transparentBack = false,
  flushMobile = false,
  frontRef,
  className = "",
}: {
  flipped: boolean;
  front: ReactNode;
  back: ReactNode;
  title: string;
  onClose: () => void;
  /** Fades out the back face card chrome & header so an inline overlay (receipt stage) floats on a transparent panel. */
  transparentBack?: boolean;
  /** Removes mobile outer padding & clips corners so a full-bleed detail hero reaches the top edge. */
  flushMobile?: boolean;
  frontRef?: Ref<HTMLDivElement>;
  className?: string;
}) {
  const t = useT();
  const reduce = useReducedMotion();
  // opacity jumps at the half-way point of the turn (the spring is edge-on at about 0.28s)
  const swap = { duration: 0, delay: reduce ? 0 : 0.28 };
  const face = "md:absolute md:inset-0 md:[backface-visibility:hidden] md:[-webkit-backface-visibility:hidden]";
  return (
    <div className={`relative md:[perspective:1100px] ${className}`}>
      <motion.div
        initial={false}
        animate={{ rotateX: flipped ? 180 : 0 }}
        transition={reduce ? { duration: 0 } : { type: "spring", bounce: 0.12, duration: 0.75 }}
        style={{ transformStyle: "preserve-3d" }}
        className="h-full md:absolute md:inset-0"
      >
        <motion.div
          ref={frontRef}
          inert={flipped}
          initial={false}
          animate={{ opacity: flipped ? 0 : 1 }}
          transition={swap}
          className={`${face} relative flex h-full flex-col rounded-[24px] bg-card md:gap-5 md:overflow-hidden md:p-6 ${
            flushMobile ? "gap-0 overflow-hidden p-0" : "gap-6 p-5"
          }`}
        >
          {front}
        </motion.div>
        <motion.div
          data-catat-stage
          inert={!flipped}
          aria-hidden={!flipped}
          initial={false}
          animate={{ opacity: flipped ? 1 : 0 }}
          transition={swap}
          style={{ rotateX: 180 }}
          className={`hidden ${face} flex-col overflow-hidden rounded-[24px] md:flex`}
        >
          <motion.div
            aria-hidden
            initial={false}
            animate={{ opacity: transparentBack ? 0 : 1 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="pointer-events-none absolute inset-0 rounded-[24px] bg-card"
          />
          <motion.div
            initial={false}
            animate={{ opacity: transparentBack ? 0 : 1 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="relative flex min-h-0 flex-1 flex-col"
          >
            <div className="flex shrink-0 items-center justify-between py-4 pr-4 pl-6">
              <h2 className="font-display text-[24px] leading-[1.15]">{title}</h2>
              <IconButton onClick={onClose} aria-label={t("Tutup")}>
                <Icon name="close" className="text-[20px]" />
              </IconButton>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{back}</div>
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  );
}
