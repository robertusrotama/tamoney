"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { GlassLens } from "./GlassLens";

/** iOS segmented control; the thumb springs between options (shared layoutId per instance). `glass` = pill-shaped Liquid Glass bar, like the nav. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  glass = false,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; tone?: string }[];
  glass?: boolean;
}) {
  const id = useId();
  const r = glass ? "rounded-full" : "rounded-[7px]";
  return (
    <div role="radiogroup" className={glass ? "glass glass-flat relative z-0 flex rounded-full p-1" : "flex rounded-[9px] bg-surface-dim p-0.5"}>
      {glass && <GlassLens surface="segment" radius={999} />}
      {options.map((o) => {
        const active = o.value === value;
        return (
          <motion.button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            whileTap={{ scale: 0.96 }}
            // inactive options answer the pointer: label darkens on hover, a faint fill under the press
            className={`group relative flex-1 ${r} ${glass ? "py-2.5" : "py-1.5"} text-[13px] font-semibold ${active ? (o.tone ?? "text-on-surface") : "text-on-surface-variant hover:text-on-surface"}`}
          >
            {!active && <span className={`absolute inset-0 ${r} bg-on-surface/0 group-active:bg-on-surface/5`} />}
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className={
                  glass
                    ? "absolute inset-0 rounded-full bg-white/75 shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.05)] dark:bg-white/15 dark:shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.12)]"
                    : "absolute inset-0 rounded-[7px] bg-card shadow-[0_3px_8px_rgb(0_0_0/0.12),0_3px_1px_rgb(0_0_0/0.04)] dark:bg-[#636366] dark:shadow-none"
                }
              />
            )}
            <span className="relative">{o.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
