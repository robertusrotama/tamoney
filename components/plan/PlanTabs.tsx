"use client";

import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";
import { useUrlState } from "@/components/analytics/useUrlState";
import { Segmented } from "@/components/ui/Segmented";
import { useT } from "@/components/I18n";
import { planTab, type PlanTab } from "@/lib/plan-tab";

/** Rencana: Budget | Goals | Tagihan, switched instantly on the client and mirrored in ?tab=. */
export function PlanTabs({ initial, budget, goals, bills }: { initial: PlanTab; budget: ReactNode; goals: ReactNode; bills: ReactNode }) {
  const t = useT();
  const [{ tab }, set] = useUrlState<{ tab: string }>({ tab: initial });
  const current = planTab(tab);
  return (
    <div className="space-y-8 sm:space-y-6">
      <div className="sm:max-w-sm">
        <Segmented
          glass
          value={current}
          onChange={(v) => set({ tab: v })}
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
