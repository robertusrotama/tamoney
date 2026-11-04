"use client";

import { AnimatePresence, motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { Segmented } from "@/components/ui/Segmented";
import { useT } from "@/components/I18n";
import { planTab } from "@/lib/plan-tab";

/**
 * Rencana: Budget | Goals | Tagihan. The tab lives only in ?tab= (no copy in state), so a link or notification to
 * another tab, back/forward, and the + button in the shell (which reads the same URL) always agree. Switching is
 * instant on the client: history.replaceState, which Next feeds back into useSearchParams.
 */
export function PlanTabs({ budget, goals, bills }: { budget: ReactNode; goals: ReactNode; bills: ReactNode }) {
  const t = useT();
  const current = planTab(useSearchParams().get("tab"));
  const set = (tab: string) => {
    const sp = new URLSearchParams(window.location.search);
    sp.set("tab", tab);
    window.history.replaceState(null, "", `${window.location.pathname}?${sp}`);
  };
  return (
    <div className="space-y-8 sm:space-y-6">
      <div className="sm:max-w-sm">
        <Segmented
          glass
          value={current}
          onChange={set}
          options={[
            { value: "budget", label: t("Budget") },
            { value: "goals", label: t("Goals") },
            { value: "tagihan", label: t("Tagihan") },
          ]}
        />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={current} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}>
          {current === "budget" ? budget : current === "goals" ? goals : bills}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
