"use client";

import { motion } from "motion/react";
import { useT } from "@/components/I18n";

/** Tinted quick-pick pills under a field, one line that scrolls sideways; the one matching the field's value is filled. */
export function Chips({ items, onPick }: { items: { key: string; label: string; on?: boolean }[]; onPick: (key: string) => void }) {
  return (
    // Clipped exactly at the fields' edges; a soft fade on the right says there's more (pr-7: the last pill clears it).
    <div className="flex [mask-image:linear-gradient(to_right,black_calc(100%-28px),transparent)] gap-2 overflow-x-auto overscroll-x-contain pr-7 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((c) => (
        <motion.button
          key={c.key}
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => onPick(c.key)}
          className={`h-9 shrink-0 rounded-full px-4 text-[15px] font-semibold whitespace-nowrap tabular-nums ${c.on ? "bg-primary text-on-primary" : "bg-primary-container text-primary"}`}
        >
          {c.label}
        </motion.button>
      ))}
    </div>
  );
}

const daysAgo = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10);

/** Hari ini · Kemarin · Kemarin lusa under a date field. */
export function DateChips({ date, today, onPick }: { date: string; today: string; onPick: (d: string) => void }) {
  const t = useT();
  const days = [today, daysAgo(today, 1), daysAgo(today, 2)];
  const labels = [t("Hari ini"), t("Kemarin"), t("Kemarin lusa")];
  return <Chips items={days.map((d, i) => ({ key: d, label: labels[i], on: date === d }))} onPick={onPick} />;
}

/** What a successful Catat saved, for the result screen. `label` = category, or "From → To" for a transfer; `origin` = where the save control was (the result's blue grows from there). */
export type Saved = { kind: "expense" | "income" | "transfer"; amount: number; label: string; icon: string; origin?: { x: number; y: number } };
