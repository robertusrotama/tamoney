"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { useT } from "@/components/I18n";
import { Icon } from "./Icon";

const SPRING = { type: "spring", bounce: 0, duration: 0.35 } as const;

/**
 * A warning banner (role=alert) that sits above the thing it is about. With `summary` it starts minimized to that one line;
 * the chevron (or the line) expands `children` as the detail.
 */
export function Alert({ summary, children, tone = "warning" }: { summary?: ReactNode; children?: ReactNode; tone?: "warning" | "negative" }) {
  const t = useT();
  const [open, setOpen] = useState(!summary);
  const color = tone === "warning" ? "bg-warning-container text-warning" : "bg-negative-container text-negative";
  return (
    <div role="alert" className={`rounded-[12px] text-[14px] font-medium ${color}`}>
      {summary && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={open ? t("Ciutkan") : t("Lihat detail")}
          className="flex w-full items-center gap-2.5 rounded-[12px] px-4 py-3 text-left focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          <Icon name="warning" className="shrink-0 text-[18px]" filled />
          <span className="min-w-0 flex-1">{summary}</span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={SPRING} className="flex shrink-0">
            <Icon name="expand_more" className="text-[20px]" />
          </motion.span>
        </button>
      )}
      <AnimatePresence initial={false}>
        {open && children && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={SPRING}
            className="overflow-hidden"
          >
            <div className={`flex items-start gap-2.5 px-4 pb-3 ${summary ? "pl-[2.875rem]" : "pt-3"}`}>
              {!summary && <Icon name="warning" className="mt-px shrink-0 text-[18px]" filled />}
              <div className="min-w-0 space-y-0.5">{children}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
