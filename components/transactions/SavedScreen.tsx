"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { BankLogo } from "@/components/wallets/BankLogo";
import { categoryTint } from "@/components/wallets/style";
import { barcodeBars, receiptMeta } from "@/lib/receipt-code";
import type { Saved, SavedWallet } from "./QuickPicks";

export type CatatPhase = "idle" | "printing" | "done";

const PRINT_EASE = [0.22, 1, 0.36, 1] as const;
const project = (v: number, rate = 0.998) => ((v / 1000) * rate) / (1 - rate);

const KIND = { expense: "Pengeluaran", income: "Pemasukan", transfer: "Transfer" } as const;
const SUBTITLE = {
  expense: "Pengeluaran sudah dicatat di Riwayat.",
  income: "Pemasukan sudah dicatat di Riwayat.",
  transfer: "Transfer antar dompet sudah tercatat.",
} as const;

function WalletBadge({ w, size = 20 }: { w?: SavedWallet; size?: number }) {
  if (w?.logo) {
    const cls = size >= 32 ? "size-8 rounded-full!" : "size-5 rounded-full!";
    return <BankLogo logo={w.logo} className={cls} />;
  }
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-surface-dim text-on-surface-variant" style={{ width: size, height: size }}>
      <Icon name={w?.icon ?? "wallet"} className={size >= 32 ? "text-[16px]" : "text-[12px]"} />
    </span>
  );
}

function MetaRow({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="shrink-0 text-on-surface-variant">{k}</span>
      <span className="flex min-w-0 items-center justify-end gap-1.5 text-right font-medium text-on-surface">{children}</span>
    </div>
  );
}

/**
 * Polaroid-style band: renders skeleton placeholders while printing upward (zero layout shift because the real
 * content reserves exact height underneath), then crossfades smoothly from skeleton into crisp ink once landed.
 */
function PolaroidBand({
  developed,
  delay,
  reduce,
  skeleton,
  children,
  className = "",
}: {
  developed: boolean;
  delay: number;
  reduce: boolean | null;
  skeleton: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <motion.div
        initial={false}
        animate={{ opacity: developed ? 1 : 0 }}
        transition={{
          duration: reduce ? 0.12 : 0.5,
          delay: developed && !reduce ? delay : 0,
          ease: PRINT_EASE,
        }}
      >
        {children}
      </motion.div>
      <motion.div
        aria-hidden
        initial={false}
        animate={developed ? { opacity: 0 } : reduce ? { opacity: 0.85 } : { opacity: [0.55, 1, 0.55] }}
        transition={
          developed
            ? { duration: reduce ? 0.1 : 0.28, delay: reduce ? 0 : delay, ease: "easeOut" }
            : reduce
              ? { duration: 0.12 }
              : { duration: 1.1, repeat: Infinity, ease: "easeInOut" }
        }
        className="pointer-events-none absolute inset-0"
      >
        {skeleton}
      </motion.div>
    </div>
  );
}

/**
 * Receipt print stage: mounted inside the Catat panel (desktop CatatFlip left card, desktop dialog, or mobile sheet).
 * Desktop has a transparent background + single secondary Close button; mobile uses a gradient background and a
 * physical drag-down-to-discard receipt card with a swipe-down hint.
 */
export function SavedScreen({
  result,
  phase,
  inline,
  onClose,
}: {
  result: Saved;
  phase: "printing" | "done";
  /** True inside desktop CatatFlip where the Close button lives in CatatButton below the card. */
  inline?: boolean;
  onClose: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const reduce = useReducedMotion();
  const printing = phase === "printing";
  const [settled, setSettled] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const developed = !printing && (settled || !!reduce);

  useEffect(() => {
    if (!developed) return;
    const id = requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el) setOverflows(el.scrollHeight > el.clientHeight + 2);
    });
    return () => cancelAnimationFrame(id);
  }, [developed]);

  // Interactive card drag physics (active once landed and whenever the card fits without needing scroll).
  const canDrag = developed && !dismissing && !overflows;
  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);
  const cardRotate = useTransform([dragX, dragY], ([x, y]: number[]) => (reduce ? 0 : Math.max(-6, Math.min(6, x * 0.03 + y * 0.008))));
  const cardScale = useTransform(dragY, [0, 260], [1, reduce ? 1 : 0.94]);
  const cardOpacity = useTransform(dragY, [60, 340], [1, 0.45]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (dismissing) return;
    const throwDown = info.offset.y + project(info.velocity.y) > 150 || info.offset.y > 100 || info.velocity.y > 420;
    if (!throwDown) {
      animate(dragX, 0, { type: "spring", bounce: 0.25, duration: 0.42 });
      animate(dragY, 0, { type: "spring", bounce: 0.25, duration: 0.42 });
      return;
    }
    setDismissing(true);
    if (reduce) return onClose();
    const targetY = Math.max(window.innerHeight * 0.72, 460);
    void Promise.all([
      animate(dragX, info.offset.x + info.velocity.x * 0.14, { duration: 0.24, ease: [0.32, 0, 0.67, 0] }),
      animate(dragY, targetY, { duration: 0.24, ease: [0.32, 0, 0.67, 0] }),
    ]).then(() => onClose());
  };

  // Capture save timestamp once per print attempt so code, serial, and WIB stamp never jump mid-print.
  const [meta] = useState(() => receiptMeta({ kind: result.kind, amount: result.amount, date: result.date }));
  const bars = useMemo(() => barcodeBars(meta.serial, 220), [meta.serial]);
  const date = result.date
    ? new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
        new Date(`${result.date}T00:00:00Z`),
      )
    : undefined;
  const tint = categoryTint(result.icon);
  const transfer = result.kind === "transfer";

  const paperAnimate = reduce
    ? { opacity: 1, y: 0 }
    : printing
      ? { opacity: 1, y: "22%" }
      : { opacity: 1, y: "0%" };

  const paperTransition = reduce
    ? { duration: 0.15 }
    : printing
      ? { type: "spring" as const, bounce: 0, duration: 0.9 }
      : { type: "spring" as const, bounce: 0, duration: 0.48 };

  const extraMetaCount = Number(!transfer && !!result.wallet) + Number(!!date) + Number(!!result.attachments) + Number(result.owedBy !== undefined);

  return (
    <motion.div
      role="status"
      aria-live="polite"
      className="receipt-stage absolute inset-0 z-20 flex flex-col overflow-hidden text-on-surface"
      initial={{ opacity: 0 }}
      animate={{ opacity: dismissing ? 0 : 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: PRINT_EASE }}
    >
      <span className="sr-only">{printing ? t("Mencetak struk…") : t("Transaksi tercatat!")}</span>

      {/* Print viewport: bottom mask fades the emerging paper edge cleanly over transparent or gradient backgrounds */}
      <div
        className={`flex min-h-0 flex-1 flex-col px-4 pb-2 md:px-5 ${
          inline ? "pt-4 pb-4" : "pt-[calc(1rem+env(safe-area-inset-top))] md:pt-5"
        }`}
      >
        <div
          ref={scrollRef}
          className={`relative min-h-0 flex-1 ${
            developed && !dismissing
              ? overflows
                ? "overflow-y-auto overscroll-contain"
                : "overflow-visible"
              : "overflow-hidden [mask-image:linear-gradient(to_bottom,black_calc(100%-56px),transparent)]"
          }`}
        >
          <div className="mx-auto flex min-h-full w-full max-w-[380px] flex-col justify-end py-1">
            <motion.div
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: "100%" }}
              animate={paperAnimate}
              exit={reduce ? { opacity: 0 } : { y: "100%", opacity: 0, transition: { duration: 0.22, ease: "easeIn" } }}
              transition={paperTransition}
              onAnimationComplete={() => {
                if (!printing) setSettled(true);
              }}
              className="my-auto w-full will-change-transform"
            >
              <motion.article
                drag={canDrag}
                dragConstraints={{ top: 0, left: 0, right: 0, bottom: 0 }}
                dragElastic={{ top: 0.08, left: 0.14, right: 0.14, bottom: 0.92 }}
                dragMomentum={false}
                onDragEnd={onDragEnd}
                style={{ x: dragX, y: dragY, rotate: cardRotate, scale: cardScale, opacity: cardOpacity }}
                whileDrag={reduce ? undefined : { scale: 0.99 }}
                className={`w-full select-none will-change-transform ${canDrag ? "cursor-grab active:cursor-grabbing" : ""} ${
                  !inline ? "drop-shadow-[0_18px_38px_rgb(0_0_0/0.18)]" : ""
                }`}
              >
                {/* Top half of receipt */}
                <div className="overflow-hidden rounded-t-[20px] bg-card text-on-surface">
                  {/* Band 1: Brand header + receipt stamp + status headline */}
                  <PolaroidBand
                    developed={developed}
                    delay={0.02}
                    reduce={reduce}
                    skeleton={
                      <div className="px-5 pt-5 pb-3.5">
                        <div className="flex items-start justify-between gap-3 pb-3.5">
                          <div className="flex items-center gap-2">
                            <span className="size-6 rounded-[6px] bg-surface-dim" />
                            <span className="h-4 w-20 rounded-full bg-surface-dim" />
                          </div>
                          <div className="flex flex-col items-end gap-1.5">
                            <span className="h-2.5 w-20 rounded-full bg-surface-dim" />
                            <span className="h-2.5 w-24 rounded-full bg-surface-dim" />
                          </div>
                        </div>
                        <span className="block h-5 w-44 rounded-full bg-surface-dim" />
                        <span className="mt-2 block h-3.5 w-56 rounded-full bg-surface-dim" />
                      </div>
                    }
                  >
                    <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3.5">
                      <div className="flex items-center gap-2">
                        <img src="/icons/logo.png" alt="" width={24} height={24} className="rounded-[6px]" />
                        <span className="font-display text-[20px] leading-none">TaMoney</span>
                      </div>
                      <div className="text-right font-mono text-[11px] leading-[1.35] text-on-surface-variant tabular-nums">
                        <p>
                          {t("Struk")} #{meta.code}
                        </p>
                        <p>{meta.stamp}</p>
                      </div>
                    </div>
                    <div className="px-5 pb-3.5">
                      <h3 className="font-display text-[25px] leading-[1.1]">{t("Transaksi tercatat!")}</h3>
                      <p className="mt-1 text-[13px] leading-snug text-on-surface-variant">{t(SUBTITLE[result.kind])}</p>
                    </div>
                  </PolaroidBand>
                </div>

                {/* Transparent punched-out ticket perforation divider */}
                <div
                  aria-hidden
                  className="relative flex h-5 items-center"
                  style={{
                    backgroundImage:
                      "radial-gradient(circle at 0 50%, transparent 10px, var(--c-card) 10.5px), radial-gradient(circle at 100% 50%, transparent 10px, var(--c-card) 10.5px)",
                    backgroundSize: "51% 100%, 51% 100%",
                    backgroundPosition: "left center, right center",
                    backgroundRepeat: "no-repeat",
                  }}
                >
                  <span className="mx-4 flex-1 border-t border-dashed border-outline" />
                </div>

                {/* Bottom half of receipt */}
                <div className="overflow-hidden rounded-b-[20px] bg-card text-on-surface">
                  {/* Band 2: Primary line item */}
                  <PolaroidBand
                    developed={developed}
                    delay={0.08}
                    reduce={reduce}
                    className="px-5 py-3.5"
                    skeleton={
                      transfer ? (
                        <div className="flex h-full flex-col justify-center gap-2 px-5 py-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="size-8 shrink-0 rounded-full bg-surface-dim" />
                              <span className="h-3.5 w-20 rounded-full bg-surface-dim" />
                            </div>
                            <span className="h-3 w-4 rounded-full bg-surface-dim" />
                            <div className="flex items-center gap-2">
                              <span className="h-3.5 w-20 rounded-full bg-surface-dim" />
                              <span className="size-8 shrink-0 rounded-full bg-surface-dim" />
                            </div>
                          </div>
                          {result.note && <span className="h-3 w-40 rounded-full bg-surface-dim" />}
                        </div>
                      ) : (
                        <div className="flex h-full items-center justify-between gap-3 px-5 py-3.5">
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <span className="size-8 shrink-0 rounded-full bg-surface-dim" />
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <span className="block h-3.5 w-28 rounded-full bg-surface-dim" />
                              {result.note && <span className="block h-3 w-36 rounded-full bg-surface-dim" />}
                            </div>
                          </div>
                          <span className="h-4 w-20 shrink-0 rounded-full bg-surface-dim" />
                        </div>
                      )
                    }
                  >
                    {transfer ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <WalletBadge w={result.wallet} size={32} />
                            <span className="truncate text-[14px] font-semibold">{result.wallet?.name}</span>
                          </div>
                          <Icon name="arrow_forward" className="shrink-0 text-[18px] text-on-surface-variant" />
                          <div className="flex min-w-0 items-center justify-end gap-2">
                            <span className="truncate text-[14px] font-semibold">{result.to?.name}</span>
                            <WalletBadge w={result.to} size={32} />
                          </div>
                        </div>
                        {result.note && <p className="text-[13px] leading-snug text-on-surface-variant">{result.note}</p>}
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <span
                            className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full"
                            style={{ background: tint.bg, color: tint.fg }}
                          >
                            <Icon name={result.icon} className="text-[17px]" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[15px] leading-snug font-semibold">{result.category ?? result.label}</p>
                            {result.note && <p className="mt-0.5 break-words text-[13px] leading-snug text-on-surface-variant">{result.note}</p>}
                          </div>
                        </div>
                        <Money value={result.amount} className="shrink-0 pt-0.5 text-[14px] font-semibold text-on-surface" />
                      </div>
                    )}
                  </PolaroidBand>

                  {/* Band 3: Inset summary block */}
                  <div className="mx-5 rounded-[14px] bg-inset px-4 py-3.5">
                    <PolaroidBand
                      developed={developed}
                      delay={0.14}
                      reduce={reduce}
                      skeleton={
                        <div>
                          <div className="flex items-center justify-between gap-3">
                            <span className="h-4 w-14 rounded-full bg-surface-dim" />
                            <span className="h-6 w-28 rounded-full bg-surface-dim" />
                          </div>
                          <div className="mt-3 space-y-2.5 border-t border-outline/40 pt-3">
                            {Array.from({ length: 1 + extraMetaCount }, (_, i) => (
                              <div key={i} className="flex items-center justify-between gap-3">
                                <span className="h-3 w-16 rounded-full bg-surface-dim" />
                                <span className="h-3 w-24 rounded-full bg-surface-dim" />
                              </div>
                            ))}
                          </div>
                        </div>
                      }
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-[15px] font-bold">{t("Total")}</span>
                        <Money
                          value={result.amount}
                          className={`font-display text-[28px] leading-[1.1] ${
                            result.kind === "income" ? "text-positive" : "text-on-surface"
                          }`}
                        />
                      </div>
                      <div className="mt-2.5 space-y-1.5 border-t border-outline/60 pt-2.5 text-[13px]">
                        <MetaRow k={t("Jenis")}>{t(KIND[result.kind])}</MetaRow>
                        {!transfer && result.wallet && (
                          <MetaRow k={t("Dompet")}>
                            <WalletBadge w={result.wallet} size={18} />
                            <span className="truncate">{result.wallet.name}</span>
                          </MetaRow>
                        )}
                        {date && (
                          <MetaRow k={t("Tanggal")}>
                            <span className="tabular-nums">{date}</span>
                          </MetaRow>
                        )}
                        {!!result.attachments && <MetaRow k={t("Lampiran")}>{t("{n} file", { n: result.attachments })}</MetaRow>}
                        {result.owedBy !== undefined && <MetaRow k={t("Reimburse")}>{result.owedBy || t("Ditagih")}</MetaRow>}
                      </div>
                    </PolaroidBand>
                  </div>

                  {/* Band 4: Decorative barcode footer */}
                  <PolaroidBand
                    developed={developed}
                    delay={0.2}
                    reduce={reduce}
                    className="px-5 pt-4 pb-5 text-center"
                    skeleton={
                      <div className="flex flex-col items-center px-5 pt-4 pb-5">
                        <span className="h-8 w-full max-w-[228px] rounded-[8px] bg-surface-dim" />
                        <span className="mt-2 h-2.5 w-32 rounded-full bg-surface-dim" />
                      </div>
                    }
                  >
                    <svg viewBox="0 0 220 32" className="mx-auto h-8 w-full max-w-[228px] text-on-surface/80" aria-hidden>
                      {bars.map((b, i) => (
                        <rect key={i} x={b.x} y={0} width={b.w} height={32} rx={0.4} fill="currentColor" />
                      ))}
                    </svg>
                    <p className="mt-1.5 font-mono text-[11px] tracking-[0.14em] text-on-surface-variant tabular-nums">{meta.serial}</p>
                  </PolaroidBand>
                </div>
              </motion.article>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Bottom affordance: swipe-down hint on phones; single secondary Close button on desktop dialog */}
      {!inline && (
        <motion.div
          initial={false}
          animate={{ opacity: developed && !dismissing ? 1 : 0, y: developed && !dismissing ? 0 : 10 }}
          transition={{ duration: 0.25, delay: developed && !reduce ? 0.12 : 0, ease: PRINT_EASE }}
          className={!developed || dismissing ? "pointer-events-none" : ""}
        >
          <div className="flex flex-col items-center gap-0.5 pt-1 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-on-surface-variant md:hidden">
            <Icon name="expand_more" className="text-[18px]" />
            <span className="text-[13px] font-medium">{t("Geser ke bawah untuk tutup")}</span>
          </div>
          <div className="mx-auto hidden w-full max-w-[380px] px-5 pt-1 pb-5 md:flex">
            <motion.button
              type="button"
              disabled={!developed || dismissing}
              whileTap={{ scale: 0.97 }}
              onClick={onClose}
              className="flex h-12 w-full items-center justify-center rounded-full bg-card text-[15px] font-semibold text-on-surface hover:brightness-95 dark:hover:brightness-125"
            >
              {t("Tutup")}
            </motion.button>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
