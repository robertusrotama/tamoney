export type PlanTab = "budget" | "goals" | "tagihan";

/** Rencana's ?tab=: anything unknown opens Budget. */
export function planTab(v: string | null | undefined): PlanTab {
  return v === "goals" || v === "tagihan" ? v : "budget";
}
