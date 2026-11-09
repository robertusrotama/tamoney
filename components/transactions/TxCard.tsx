"use client";

import { motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { LocalDate } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import type { TxWithCategory } from "@/lib/queries";
import { wibDate, wibTime } from "@/lib/reports";
import { txText } from "./TxRow";

const ACTIONS = 144; // two 64px squares + the gaps around them

/** One row of a list may be open at a time; a press outside it or Esc closes it. */
export function useOpenRow() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    const down = (e: PointerEvent) => !(e.target as Element).closest("[data-open-row]") && setId(null);
    const key = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("dialog[open]") && setId(null);
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [id]);
  return { isOpen: (x: string) => x === id, toggle: (x: string) => setId((c) => (c === x ? null : x)) };
}

/**
 * A transaction as a grey card. Pressing it opens the row: the card gives up the room on its right for the
 * edit and delete squares (`actions`). Closed, the squares have no width and cannot be tabbed to.
 */
export function TxCard({
  tx,
  walletName,
  showDate,
  open,
  onToggle,
  actions,
}: {
  tx: TxWithCategory;
  walletName: (id: string) => string;
  /** the list is not grouped by day, so each row says its own date */
  showDate?: boolean;
  open: boolean;
  onToggle: () => void;
  actions: ReactNode;
}) {
  const { transfer, title, subtitle, signed } = txText(tx, walletName);
  return (
    <div data-open-row={open ? "" : undefined} className="flex items-stretch">
      <div
        role="button"
        data-cursor="block"
        tabIndex={0}
        aria-expanded={open}
        onClick={onToggle}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
            e.preventDefault();
            onToggle();
          }
        }}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-[16px] bg-inset p-3 outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-card">
          <Icon name={transfer ? "swap_horiz" : (tx.category_icon ?? "receipt")} className="text-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[15px] font-medium">
            <span className="truncate">{title}</span>
            {!!tx.attachments?.length && <Icon name="attach_file" className="shrink-0 text-[14px] text-on-surface-variant" />}
          </p>
          <p className="truncate text-[13px] text-on-surface-variant">{subtitle}</p>
        </div>
        <div className="shrink-0 text-right">
          <Money value={signed} sign={transfer ? "none" : "plus"} className="text-[15px] font-semibold" />
          <p className="text-[13px] text-on-surface-variant tabular-nums">
            {showDate && (
              <>
                <LocalDate date={wibDate(tx.occurred_at)} options={{ day: "numeric", month: "short" }} />,{" "}
              </>
            )}
            {wibTime(tx.occurred_at)}
          </p>
        </div>
      </div>
      <motion.div
        initial={false}
        animate={{ width: open ? ACTIONS : 0, opacity: open ? 1 : 0 }}
        transition={{ type: "spring", bounce: 0, duration: 0.35 }}
        inert={!open}
        className="shrink-0 overflow-hidden"
      >
        <div className="h-full pl-2" style={{ width: ACTIONS }}>
          {actions}
        </div>
      </motion.div>
    </div>
  );
}
