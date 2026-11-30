"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { MonthGrid } from "@/components/ui/MonthGrid";
import { Popover } from "@/components/ui/Popover";

/** Tinted quick-pick pills under a field, one line that scrolls sideways; the one matching the field's value is filled. */
export function Chips({ items, onPick, tint }: { items: { key: string; label: string; on?: boolean }[]; onPick: (key: string) => void; /** colours the pills (a category's pastel); default is the primary blue */ tint?: { bg: string; fg: string } }) {
  return (
    // Clipped exactly at the fields' edges; a soft fade on the right says there's more (pr-7: the last pill clears it).
    <div className="flex [mask-image:linear-gradient(to_right,black_calc(100%-28px),transparent)] gap-2 overflow-x-auto overscroll-x-contain pr-7 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((c) => (
        <motion.button
          key={c.key}
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => onPick(c.key)}
          style={tint ? (c.on ? { background: tint.fg, color: "#fff" } : { background: tint.bg, color: tint.fg }) : undefined}
          className={`h-9 shrink-0 rounded-full px-4 text-[15px] font-semibold whitespace-nowrap tabular-nums ${tint ? "" : c.on ? "bg-primary text-on-primary" : "bg-primary-container text-primary"}`}
        >
          {c.label}
        </motion.button>
      ))}
    </div>
  );
}

const daysAgo = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10);

const short = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(2, 4)}`;
const pill = "flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none";

/**
 * The date as one row of rounded pills: Hari ini · Kemarin · a calendar pill. Another date picked in the calendar
 * turns that pill active and shows it short (08/12/26). Posts YYYY-MM-DD as `name`.
 */
export function DatePicks({ name, date, today, onPick }: { name: string; date: string; today: string; onPick: (d: string) => void }) {
  const t = useT();
  const yesterday = daysAgo(today, 1);
  const custom = date !== today && date !== yesterday;
  const [view, setView] = useState(date.slice(0, 7));
  const quick = (d: string, label: string) => (
    <motion.button
      key={d}
      type="button"
      whileTap={{ scale: 0.94 }}
      aria-pressed={date === d}
      onClick={() => onPick(d)}
      className={`${pill} ${date === d ? "bg-primary text-on-primary" : "bg-primary-container text-primary"}`}
    >
      {label}
    </motion.button>
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input type="hidden" name={name} value={date} />
      {quick(today, t("Hari ini"))}
      {quick(yesterday, t("Kemarin"))}
      <Popover
        variant="chip"
        width={300}
        ariaLabel={t("Pilih tanggal")}
        tone={`${pill} ${custom ? "bg-primary text-on-primary" : "bg-primary-container text-primary"}`}
        label={
          <>
            <Icon name="calendar_today" className="text-[18px]" />
            <span className="tabular-nums">{custom ? short(date) : t("Pilih tanggal")}</span>
          </>
        }
      >
        {(close) => (
          <div className="p-1.5">
            <MonthGrid
              view={view}
              onView={setView}
              today={today}
              layoutId={`date-${name}`}
              edge={(d) => d === date}
              onPick={(d) => {
                onPick(d);
                close();
              }}
            />
          </div>
        )}
      </Popover>
    </div>
  );
}

/** What a successful Catat saved, for the result screen. `label` = category, or "From → To" for a transfer; `origin` = where the save control was (the result's blue grows from there). */
export type SavedWallet = { name: string; icon: string; logo?: string };
export type Saved = {
  kind: "expense" | "income" | "transfer";
  amount: number;
  label: string;
  icon: string;
  origin?: { x: number; y: number };
  /** For the receipt: where it came from (a transfer's source) or went to / was taken from. */
  wallet?: SavedWallet;
  /** A transfer's destination. */
  to?: SavedWallet;
  /** The category's name (not a transfer). */
  category?: string;
  note?: string;
  date?: string;
  attachments?: number;
  /** Reimburse: who still owes it ("" when no name was given). */
  owedBy?: string;
};
