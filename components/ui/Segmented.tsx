"use client";

import { motion } from "motion/react";
import { useId } from "react";

/** iOS segmented control; the thumb springs between options (shared layoutId per instance). `pill` = a light rounded track with a white pill thumb. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  pill = false,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; tone?: string }[];
  pill?: boolean;
}) {
  const id = useId();
  const r = pill ? "rounded-full" : "rounded-[7px]";
  return (
    <div role="radiogroup" className={pill ? "flex h-12 rounded-full bg-on-surface/5 p-1" : "flex rounded-[9px] bg-surface-dim p-0.5"}>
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
            className={`group relative flex-1 ${r} ${pill ? "flex items-center justify-center text-[15px]" : "py-1.5 text-[13px]"} font-semibold ${active ? (o.tone ?? "text-on-surface") : "text-on-surface-variant hover:text-on-surface"}`}
          >
            {!active && <span className={`absolute inset-0 ${r} bg-on-surface/0 group-active:bg-on-surface/5`} />}
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className={
                  pill
                    ? "absolute inset-0 rounded-full bg-white shadow-[0_2px_8px_rgb(0_0_0/0.12),0_0_0_0.5px_rgb(0_0_0/0.04)] dark:bg-[#636366] dark:shadow-none"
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
