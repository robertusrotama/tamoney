"use client";

import gsap from "gsap";
import { Draggable } from "gsap/Draggable";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { dayHeader } from "@/components/analytics/AnalyticsView";
import { useLocale, useT } from "@/components/I18n";
import { TxCard } from "@/components/transactions/TxCard";
import { IconButton } from "@/components/ui/Button";
import { FormError } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { groupTxs } from "@/lib/drilldown";
import type { TxWithCategory } from "@/lib/queries";
import type { Holding, Wallet, WalletType } from "@/lib/types";
import { isLoan, loanUsage } from "@/lib/wallet-groups";
import { resolveSheetSnap, sheetDetents, snapTargetY, type SheetDetents, type SheetSnap } from "@/lib/wallet-sheet";
import { Portfolio } from "./Portfolio";
import { WalletForm } from "./WalletForm";

gsap.registerPlugin(Draggable);

const noop = () => () => {};

/**
 * Phone draggable transaction history sheet (half-sheet <-> full history).
 * Stays mounted across back-card switches so tapping another card in the stack updates the
 * history in-place without re-animating or reloading the sheet.
 */
export function MobileWalletSheet({
  wallet,
  wallets,
  formTypes,
  hasCardFace,
  flipped,
  error,
  editing,
  minHalfY,
  onEditChange,
  onDelete,
  onClose,
  txs,
  walletName,
  onOpenTx,
  positions,
  quotes,
  quotesAt,
  quotesStatus,
  onRefreshQuotes,
}: {
  wallet: Wallet;
  wallets: Wallet[];
  formTypes: WalletType[];
  hasCardFace: boolean;
  flipped: boolean;
  error?: string;
  editing: boolean;
  minHalfY?: number;
  onEditChange: (v: boolean) => void;
  onDelete: () => void;
  onClose: () => void;
  txs: TxWithCategory[];
  walletName: (id: string) => string;
  onOpenTx: (tx: TxWithCategory) => void;
  positions: Holding[];
  quotes: Record<string, number>;
  quotesAt: Date | null;
  quotesStatus: "idle" | "ok" | "stale";
  onRefreshQuotes: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);
  const draggableRef = useRef<Draggable | null>(null);
  const swipeStart = useRef<{ y: number; scrollTop: number } | null>(null);

  const [snap, setSnap] = useState<"half" | "full">("half");
  const [detents, setDetents] = useState<SheetDetents>(() => sheetDetents(typeof window === "undefined" ? 844 : window.innerHeight, minHalfY));
  const detentsRef = useRef(detents);
  const minHalfRef = useRef(minHalfY);
  const snapRef = useRef<"half" | "full">(snap);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    detentsRef.current = detents;
  }, [detents]);

  useEffect(() => {
    minHalfRef.current = minHalfY;
  }, [minHalfY]);

  useEffect(() => {
    snapRef.current = snap;
  }, [snap]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const animateClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      onCloseRef.current();
      return;
    }
    const d = detentsRef.current;
    gsap.killTweensOf(sheetRef.current);
    if (sheetRef.current) {
      gsap.to(sheetRef.current, { y: d.closeY, duration: 0.28, ease: "power3.in", onComplete: () => onCloseRef.current() });
    } else {
      onCloseRef.current();
    }
  }, []);

  const snapTo = useCallback(
    (target: SheetSnap) => {
      if (target === "close") {
        animateClose();
        return;
      }
      const sheet = sheetRef.current;
      const d = detentsRef.current;
      const nextY = target === "full" ? d.fullY : d.halfY;
      setSnap(target);
      if (!sheet) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      gsap.to(sheet, {
        y: nextY,
        duration: reduce ? 0 : 0.36,
        ease: "power3.out",
        overwrite: "auto",
        onUpdate: () => draggableRef.current?.update(),
      });
    },
    [animateClose],
  );

  // Lock body scroll while sheet is open and support Esc + resize
  useEffect(() => {
    if (!mounted) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) animateClose();
    };
    const onResize = () => {
      const next = sheetDetents(window.innerHeight, minHalfRef.current);
      detentsRef.current = next;
      setDetents(next);
      draggableRef.current?.applyBounds({ minY: next.fullY, maxY: next.closeY });
      if (!closingRef.current && sheetRef.current) {
        gsap.set(sheetRef.current, { y: snapTargetY(snapRef.current, next) });
        draggableRef.current?.update();
      }
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [mounted, animateClose]);

  // Entrance animation + GSAP Draggable setup (runs ONLY on initial open, never on wallet switch)
  useEffect(() => {
    if (!mounted) return;
    const sheet = sheetRef.current;
    const handle = handleRef.current;
    if (!sheet || !handle) return;

    const initialDetents = sheetDetents(window.innerHeight, minHalfRef.current);
    detentsRef.current = initialDetents;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const velocity = { prevY: initialDetents.halfY, prevT: performance.now(), vy: 0 };

    const ctx = gsap.context(() => {
      gsap.fromTo(
        sheet,
        { y: reduce ? initialDetents.halfY : initialDetents.closeY },
        { y: initialDetents.halfY, duration: reduce ? 0 : 0.42, ease: "power3.out" },
      );

      const [inst] = Draggable.create(sheet, {
        type: "y",
        trigger: handle,
        bounds: { minY: initialDetents.fullY, maxY: initialDetents.closeY },
        allowContextMenu: true,
        onPress() {
          gsap.killTweensOf(sheet);
          velocity.prevY = this.y;
          velocity.prevT = performance.now();
          velocity.vy = 0;
        },
        onDrag() {
          const now = performance.now();
          const dt = Math.max(8, now - velocity.prevT);
          velocity.vy = ((this.y - velocity.prevY) / dt) * 1000;
          velocity.prevY = this.y;
          velocity.prevT = now;
        },
        onRelease() {
          const next = resolveSheetSnap(this.y, velocity.vy, detentsRef.current);
          snapTo(next);
        },
      });
      draggableRef.current = inst;
    });

    return () => {
      draggableRef.current = null;
      ctx.revert();
    };
  }, [mounted, snapTo]);

  // Keep half detent aligned below the active card when measured minHalfY updates
  useEffect(() => {
    if (!mounted || minHalfY === undefined) return;
    const next = sheetDetents(window.innerHeight, minHalfY);
    detentsRef.current = next;
    draggableRef.current?.applyBounds({ minY: next.fullY, maxY: next.closeY });
    if (!closingRef.current && snapRef.current === "half" && sheetRef.current) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      gsap.to(sheetRef.current, {
        y: next.halfY,
        duration: reduce ? 0 : 0.28,
        ease: "power3.out",
        onUpdate: () => draggableRef.current?.update(),
      });
    }
  }, [mounted, minHalfY]);

  // Reset internal scroll on card switch, and cancel any in-flight close if user picked another card
  useEffect(() => {
    if (closingRef.current && sheetRef.current) {
      closingRef.current = false;
      gsap.killTweensOf(sheetRef.current);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      gsap.to(sheetRef.current, {
        y: snapTargetY(snapRef.current, detentsRef.current),
        duration: reduce ? 0 : 0.25,
        ease: "power3.out",
        onUpdate: () => draggableRef.current?.update(),
      });
    }
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [wallet.id]);

  if (!mounted) return null;

  const loan = isLoan(wallet.type);
  const shownValue = loan ? loanUsage(wallet.balance, wallet.credit_limit ?? null).used : wallet.balance;

  return createPortal(
    <div
      ref={sheetRef}
      role="dialog"
      aria-label={wallet.name}
      style={{ height: `calc(100dvh - ${detents.fullY}px)` }}
      className="fixed inset-x-0 top-0 z-30 flex flex-col overflow-hidden rounded-t-[24px] bg-card shadow-dialog will-change-transform md:hidden"
    >
      <div ref={handleRef} className="shrink-0 touch-none select-none px-4 pt-2.5 pb-3">
        <div className="mb-2.5 flex justify-center">
          <span className="h-1.5 w-10 rounded-full bg-on-surface-variant/35" />
        </div>
        {editing ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <IconButton onClick={() => onEditChange(false)} aria-label={t("Kembali")}>
                <Icon name="arrow_back" className="text-[20px]" />
              </IconButton>
              <h2 className="font-display text-[19px] leading-tight">{t("Ubah Dompet")}</h2>
            </div>
            <IconButton onClick={animateClose} aria-label={t("Tutup")} className="bg-surface-dim">
              <Icon name="close" className="text-[18px]" />
            </IconButton>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="font-display truncate text-[19px] leading-tight">{wallet.name}</h2>
              <p className="mt-0.5 text-[13px] text-on-surface-variant">
                {loan ? t("Terpakai") : t("Saldo")} <Money value={shownValue} sensitive className="font-medium text-on-surface" />
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <IconButton
                onClick={() => {
                  snapTo("full");
                  onEditChange(true);
                }}
                aria-label={t("Ubah {name}", { name: wallet.name })}
                className="bg-surface-dim"
              >
                <Icon name="edit" className="text-[17px]" />
              </IconButton>
              <IconButton
                onClick={onDelete}
                aria-label={t("Hapus {name}", { name: wallet.name })}
                className="bg-surface-dim"
              >
                <Icon name="delete" className="text-[17px]" />
              </IconButton>
              <IconButton
                onClick={() => snapTo(snap === "full" ? "half" : "full")}
                aria-label={snap === "full" ? t("Perkecil") : t("Lihat semua")}
                className="bg-surface-dim"
              >
                <Icon name={snap === "full" ? "expand_more" : "arrow_drop_up"} className="text-[20px]" />
              </IconButton>
              <IconButton onClick={animateClose} aria-label={t("Tutup")} className="bg-surface-dim">
                <Icon name="close" className="text-[18px]" />
              </IconButton>
            </div>
          </div>
        )}
      </div>

      <div
        ref={scrollRef}
        onTouchStart={(e) => {
          swipeStart.current = { y: e.touches[0]?.clientY ?? 0, scrollTop: e.currentTarget.scrollTop };
        }}
        onTouchMove={(e) => {
          if (editing) return;
          const s = swipeStart.current;
          if (!s) return;
          const dy = (e.touches[0]?.clientY ?? 0) - s.y;
          if (snap === "half" && dy < -28) {
            swipeStart.current = null;
            snapTo("full");
          } else if (snap === "full" && s.scrollTop <= 0 && e.currentTarget.scrollTop <= 0 && dy > 44) {
            swipeStart.current = null;
            snapTo("half");
          }
        }}
        onTouchEnd={() => {
          swipeStart.current = null;
        }}
        className={`min-h-0 flex-1 overscroll-contain px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] ${
          snap === "full" || editing ? "overflow-y-auto" : "overflow-y-hidden"
        }`}
      >
        {editing ? (
          <div className="pt-1 pb-4">
            <WalletForm key={wallet.id} wallet={wallet} wallets={wallets} types={formTypes} onDone={() => onEditChange(false)} />
          </div>
        ) : (
          <div className="flex flex-col gap-3 pb-2">
            <FormError message={error} />
            {hasCardFace && !flipped && (
              <p className="text-[12px] text-on-surface-variant">{t("Ketuk kartu untuk melihat sisi belakang")}</p>
            )}
            {wallet.type === "stock" && (
              <Portfolio
                wallet={wallet}
                holdings={positions}
                fundingName={walletName(wallet.funding_wallet_id ?? "")}
                quotes={quotes}
                at={quotesAt}
                status={quotesStatus}
                onRefresh={onRefreshQuotes}
              />
            )}

            {txs.length === 0 ? (
              <p className="px-2 py-8 text-center text-[14px] text-on-surface-variant">{t("Belum ada transaksi.")}</p>
            ) : (
              <div className="space-y-2">
                {groupTxs(txs, "hari", "desc").map((g) => (
                  <div key={g.key} className="space-y-2">
                    <p className="px-2 pt-2 pb-1 text-[13px] text-on-surface-variant tabular-nums">{dayHeader(g.key, locale)}</p>
                    {g.items.map((x) => (
                      <TxCard key={x.id} tx={x} walletName={walletName} onOpen={() => onOpenTx(x)} />
                    ))}
                  </div>
                ))}
                <div className="flex justify-center pt-2">
                  <Link
                    href={`/?dompet=${wallet.id}`}
                    className="inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold text-primary hover:bg-primary-container focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                  >
                    {t("Lihat semua")}
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
