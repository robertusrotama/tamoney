"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef } from "react";
import { useT } from "@/components/I18n";
import { EmptyState } from "@/components/ui/EmptyState";
import type { CardNetwork } from "@/lib/card-network";
import type { Wallet } from "@/lib/types";
import { circularStackSlot, MAX_PEEK, PEEK_STEP, STACK_STEP, stackCardTarget } from "@/lib/wallet-sheet";
import { FlipCard } from "./FlipCard";
import { SortableCard } from "./SortableCard";
import { CARD_H, WalletBack, WalletFace } from "./WalletFace";

gsap.registerPlugin(ScrollTrigger);

const masked = (w: Wallet) => (w.card_last4 ? { number: `•••• ${w.card_last4}` } : undefined);

/**
 * Phone wallet stack: full-width vertical overlapping cards with GSAP bottom-up reveal and smooth scroll.
 * Every card slot stays strictly CARD_H tall so circular wrapping keeps exact peek separation even at index 0.
 */
export function MobileWalletStack({
  list,
  tabKey,
  inv,
  networks,
  pickedId,
  flipped,
  face,
  onPick,
  onFlip,
  onFront,
  onMove,
  onDrop,
  onSheetMinY,
}: {
  list: Wallet[];
  tabKey: string;
  inv: boolean;
  networks: Record<string, CardNetwork>;
  pickedId: string | null;
  flipped: boolean;
  face: { number: string; expiry: string; holder?: string } | null;
  onPick: (id: string) => void;
  onFlip: () => void;
  onFront: () => void;
  onMove: (id: string, to: number) => void;
  onDrop: () => void;
  onSheetMinY?: (y: number | undefined) => void;
}) {
  const t = useT();
  const stackRef = useRef<HTMLDivElement>(null);
  const pickedRef = useRef<string | null>(pickedId);
  const onSheetMinYRef = useRef(onSheetMinY);
  const enteringRef = useRef(false);
  const wasPickedRef = useRef(false);
  const prevTabRef = useRef(tabKey);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const swipedRef = useRef(false);
  const swipeTimerRef = useRef<number | undefined>(undefined);
  const wheelCooldown = useRef(0);
  const count = list.length;
  const orderKey = list.map((w) => w.id).join(",");
  const pickedIndex = pickedId ? list.findIndex((w) => w.id === pickedId) : -1;

  useEffect(() => {
    pickedRef.current = pickedId;
  }, [pickedId]);

  useEffect(() => {
    onSheetMinYRef.current = onSheetMinY;
  }, [onSheetMinY]);

  useEffect(() => () => window.clearTimeout(swipeTimerRef.current), []);

  const stepCard = useCallback(
    (delta: 1 | -1) => {
      if (pickedIndex < 0 || count <= 1) return;
      const nextIdx = (pickedIndex + delta + count) % count;
      onPick(list[nextIdx].id);
    },
    [pickedIndex, count, list, onPick],
  );

  // Bottom-to-top GSAP reveal on mount and tab switch
  useEffect(() => {
    const root = stackRef.current;
    if (!root || count === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (pickedRef.current) return;

    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>("[data-stack-card]", root);
      if (cards.length === 0) return;
      enteringRef.current = true;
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
          onComplete: () => {
            enteringRef.current = false;
          },
        },
      );
    }, stackRef);

    return () => {
      enteringRef.current = false;
      ctx.revert();
    };
  }, [tabKey, count]);

  // Smooth GSAP scroll compression while unpicked (re-binds cleanly if user reorders cards)
  useEffect(() => {
    const root = stackRef.current;
    if (!root || count === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>("[data-stack-card]", root);
      if (cards.length === 0) return;

      const ySetters = cards.map((el) => gsap.quickTo(el, "y", { duration: 0.45, ease: "power2.out" }));
      const scaleSetters = cards.map((el) => gsap.quickTo(el, "scale", { duration: 0.45, ease: "power2.out" }));
      const mid = (cards.length - 1) / 2;

      ScrollTrigger.create({
        trigger: root,
        start: "top 85%",
        end: "bottom 15%",
        onUpdate: (self) => {
          if (pickedRef.current || enteringRef.current) return;
          const shift = self.progress - 0.5;
          cards.forEach((_, idx) => {
            const dist = idx - mid;
            ySetters[idx](dist * shift * -14);
            scaleSetters[idx](1 - Math.abs(shift) * 0.015 * Math.max(0, cards.length - 1 - idx) * 0.25);
          });
        },
      });
    }, stackRef);

    return () => ctx.revert();
  }, [tabKey, orderKey, count]);

  // In-place GSAP infinite circular stack transition when a card is picked, switched, or closed
  useEffect(() => {
    const root = stackRef.current;
    const isPicked = pickedIndex >= 0;
    const wasPicked = wasPickedRef.current;
    const tabChanged = prevTabRef.current !== tabKey;
    prevTabRef.current = tabKey;
    wasPickedRef.current = isPicked;

    if (!root || count === 0) return;
    if (tabChanged && !isPicked) return; // let the entrance reveal play without cancelling it
    if (!isPicked && !wasPicked) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dur = reduce ? 0 : 0.42;
    const cards = gsap.utils.toArray<HTMLElement>("[data-stack-card]", root);
    if (cards.length === 0) return;

    if (!isPicked) {
      gsap.to(cards, {
        y: 0,
        opacity: 1,
        scale: 1,
        duration: dur,
        ease: "power3.out",
        overwrite: "auto",
      });
      return;
    }

    if (!wasPicked && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }

    const peekCount = Math.min(Math.max(0, count - 1), MAX_PEEK);
    const activeY = peekCount * PEEK_STEP;
    const rect = root.getBoundingClientRect();
    onSheetMinYRef.current?.(Math.round(rect.top + activeY + CARD_H + 14));

    cards.forEach((el, i) => {
      const target = stackCardTarget(i, pickedIndex, count);
      gsap.to(el, {
        ...target,
        duration: dur,
        ease: "power3.out",
        overwrite: "auto",
      });
    });
  }, [pickedIndex, count, tabKey]);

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
    <div
      ref={stackRef}
      onTouchStart={(e) => {
        swipedRef.current = false;
        window.clearTimeout(swipeTimerRef.current);
        if (pickedIndex < 0 || count <= 1) return;
        const pt = e.touches[0];
        if (!pt) return;
        touchStart.current = { x: pt.clientX, y: pt.clientY };
      }}
      onTouchMove={(e) => {
        const s = touchStart.current;
        if (!s || pickedIndex < 0 || count <= 1) return;
        const pt = e.touches[0];
        if (!pt) return;
        const dx = pt.clientX - s.x;
        const dy = pt.clientY - s.y;
        if (Math.abs(dy) > 30 && Math.abs(dy) > Math.abs(dx) * 1.4) {
          touchStart.current = null;
          swipedRef.current = true;
          stepCard(dy > 0 ? -1 : 1);
        }
      }}
      onTouchEnd={() => {
        touchStart.current = null;
        if (swipedRef.current) {
          window.clearTimeout(swipeTimerRef.current);
          swipeTimerRef.current = window.setTimeout(() => {
            swipedRef.current = false;
          }, 0);
        }
      }}
      onClickCapture={(e) => {
        if (!swipedRef.current) return;
        swipedRef.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
      onWheel={(e) => {
        if (pickedIndex < 0 || count <= 1 || Math.abs(e.deltaY) < 16) return;
        const now = performance.now();
        if (now - wheelCooldown.current < 260) return;
        wheelCooldown.current = now;
        stepCard(e.deltaY > 0 ? 1 : -1);
      }}
      className={`relative z-20 pt-1 pb-2 ${pickedIndex >= 0 ? "touch-none" : ""}`}
    >
      <div className="flex flex-col">
        {list.map((w, i) => {
          const isPicked = w.id === pickedId;
          const info = pickedIndex >= 0 ? circularStackSlot(i, pickedIndex, count, MAX_PEEK) : null;
          const hiddenCard = info ? !info.visible : false;
          const zIndex = info ? info.zIndex : i + 1;
          return (
            <SortableCard
              key={w.id}
              id={w.id}
              index={i}
              count={count}
              step={STACK_STEP}
              axis="y"
              disabled={pickedIndex >= 0}
              onMove={onMove}
              onDrop={onDrop}
              style={{ zIndex, marginBottom: i < count - 1 ? STACK_STEP - CARD_H : 0 }}
            >
              <div
                data-stack-card
                aria-hidden={hiddenCard || undefined}
                className={`will-change-transform ${hiddenCard ? "pointer-events-none" : "pointer-events-auto"}`}
              >
                {isPicked ? (
                  face ? (
                    <FlipCard
                      name={w.name}
                      flipped={flipped}
                      onToggle={onFlip}
                      onFront={onFront}
                      front={<WalletFace wallet={w} card={masked(w)} network={networks[w.id]} />}
                      back={<WalletBack wallet={w} card={face} network={networks[w.id]} />}
                    />
                  ) : (
                    <FlipCard name={w.name} front={<WalletFace wallet={w} network={networks[w.id]} />} />
                  )
                ) : (
                  <motion.button
                    type="button"
                    onClick={() => onPick(w.id)}
                    aria-label={t("Buka kartu {name}", { name: w.name })}
                    whileTap={{ scale: 0.98 }}
                    className="relative block w-full rounded-[16px] text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <WalletFace wallet={w} card={masked(w)} network={networks[w.id]} />
                  </motion.button>
                )}
              </div>
            </SortableCard>
          );
        })}
      </div>
    </div>
  );
}
