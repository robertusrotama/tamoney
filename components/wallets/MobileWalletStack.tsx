"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import { useT } from "@/components/I18n";
import { EmptyState } from "@/components/ui/EmptyState";
import type { CardNetwork } from "@/lib/card-network";
import type { Wallet } from "@/lib/types";
import { SortableCard } from "./SortableCard";
import { CARD_H, WalletFace } from "./WalletFace";

gsap.registerPlugin(ScrollTrigger);

const STACK_STEP = 76; // px of each card's top strip exposed above the next card
const masked = (w: Wallet) => (w.card_last4 ? { number: `•••• ${w.card_last4}` } : undefined);

/**
 * Phone default wallet list: full-width vertical overlapping card stack with GSAP bottom-up reveal
 * and smooth scroll compression. Long-press + drag vertically still reorders cards via SortableCard.
 */
export function MobileWalletStack({
  list,
  tabKey,
  inv,
  networks,
  onPick,
  onMove,
  onDrop,
}: {
  list: Wallet[];
  tabKey: string;
  inv: boolean;
  networks: Record<string, CardNetwork>;
  onPick: (id: string) => void;
  onMove: (id: string, to: number) => void;
  onDrop: () => void;
}) {
  const t = useT();
  const stackRef = useRef<HTMLDivElement>(null);
  const count = list.length;

  useEffect(() => {
    const root = stackRef.current;
    if (!root || count === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>("[data-stack-card]", root);
      if (cards.length === 0) return;

      // Reveal from bottom to top on mount / tab change
      gsap.fromTo(
        cards,
        { y: 64, opacity: 0, scale: 0.96 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.54,
          stagger: 0.045,
          ease: "power3.out",
          overwrite: "auto",
        },
      );

      // Smooth GSAP scroll response as the stack travels through the viewport
      const ySetters = cards.map((el) => gsap.quickTo(el, "y", { duration: 0.45, ease: "power2.out" }));
      const scaleSetters = cards.map((el) => gsap.quickTo(el, "scale", { duration: 0.45, ease: "power2.out" }));
      const mid = (cards.length - 1) / 2;

      ScrollTrigger.create({
        trigger: root,
        start: "top 85%",
        end: "bottom 15%",
        onUpdate: (self) => {
          const shift = self.progress - 0.5; // -0.5 (below) to +0.5 (scrolled up)
          cards.forEach((_, idx) => {
            const dist = idx - mid;
            ySetters[idx](dist * shift * -14);
            scaleSetters[idx](1 - Math.abs(shift) * 0.015 * Math.max(0, cards.length - 1 - idx) * 0.25);
          });
        },
      });
    }, stackRef);

    return () => ctx.revert();
  }, [tabKey, count]);

  if (count === 0) {
    return (
      <section className="rounded-[24px] bg-card p-3">
        <EmptyState icon={inv ? "show_chart" : "account_balance_wallet"} title={inv ? t("Belum ada dompet investasi") : t("Belum ada dompet di sini")}>
          <p className="text-[15px]">
            {inv
              ? t("Buat dompet Investasi Pasif untuk buying power, lalu Investasi Aktif untuk sahammu.")
              : t("Ketuk Tambah untuk membuat dompet dengan jenis di kelompok ini.")}
          </p>
        </EmptyState>
      </section>
    );
  }

  return (
    <div ref={stackRef} className="relative pt-1 pb-2">
      <div className="flex flex-col">
        {list.map((w, i) => (
          <SortableCard
            key={w.id}
            id={w.id}
            index={i}
            count={count}
            step={STACK_STEP}
            axis="y"
            onMove={onMove}
            onDrop={onDrop}
            style={{ zIndex: i + 1, marginBottom: i < count - 1 ? STACK_STEP - CARD_H : 0 }}
          >
            <div data-stack-card className="will-change-transform">
              <motion.button
                type="button"
                onClick={() => onPick(w.id)}
                aria-label={t("Buka kartu {name}", { name: w.name })}
                whileTap={{ scale: 0.98 }}
                className="relative block w-full rounded-[16px] text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <WalletFace wallet={w} card={masked(w)} network={networks[w.id]} />
              </motion.button>
            </div>
          </SortableCard>
        ))}
      </div>
    </div>
  );
}
