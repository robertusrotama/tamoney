"use client";

import { motion } from "motion/react";
import { useT } from "@/components/I18n";

/** Phone sub-menu pill switcher matching Riwayat/Dashboard design; desktop uses the top-center SubNav. */
export function MobileTabs<T extends string>({
  value,
  onChange,
  options,
  layoutId,
  className = "",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  layoutId: string;
  className?: string;
}) {
  const t = useT();
  return (
    <div role="tablist" aria-label={t("Sub-menu")} className={`flex shrink-0 gap-1 rounded-[20px] bg-card p-1.5 md:hidden ${className}`}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <motion.button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            whileTap={{ scale: 0.96 }}
            className="relative flex h-9 flex-1 items-center justify-center rounded-full text-[14px] font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: "spring", bounce: 0, duration: 0.35 }}
                className="absolute inset-0 rounded-full bg-on-surface"
              />
            )}
            <span className={`relative ${active ? "text-card" : "text-on-surface-variant"}`}>{o.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
