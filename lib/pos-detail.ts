import type { TxWithCategory } from "./queries";
import { isRefund } from "./reports";
import type { BudgetGroup, Category } from "./types";

export type PosDetail = {
  /** per category (goal deposits grouped as `goalLabel`), biggest first */
  breakdown: { name: string; icon: string; total: number; n: number }[];
  txs: TxWithCategory[];
};

/**
 * What each pos of a period was spent on: its categories' expenses and refunds, plus, for the savings pos, the transfers
 * into and out of goal wallets. `rows` are the transactions of the period.
 */
export function posDetails(
  groups: BudgetGroup[],
  categories: Pick<Category, "id" | "budget_group_id">[],
  rows: TxWithCategory[],
  goals: { id: string; wallet_id: string }[],
  goalLabel: string,
): Record<string, PosDetail> {
  const goalWallet = new Map(goals.map((g) => [g.id, g.wallet_id]));
  return Object.fromEntries(
    groups.map((group) => {
      const inPos = new Set(categories.filter((c) => c.budget_group_id === group.id).map((c) => c.id));
      const txs = rows.filter(
        (t) =>
          ((t.kind === "expense" || isRefund(t)) && t.category_id && inPos.has(t.category_id)) ||
          (group.is_savings && t.kind === "transfer" && t.goal_id && [t.wallet_id, t.to_wallet_id].includes(goalWallet.get(t.goal_id) ?? "")),
      );
      const byCat = new Map<string, PosDetail["breakdown"][number]>();
      for (const t of txs) {
        const key = t.kind === "transfer" ? "goal" : t.category_id!;
        const sign = isRefund(t) || (t.kind === "transfer" && t.wallet_id === goalWallet.get(t.goal_id!)) ? -1 : 1;
        const cur = byCat.get(key) ?? { name: key === "goal" ? goalLabel : (t.category_name ?? "—"), icon: key === "goal" ? "savings" : (t.category_icon ?? "more_horiz"), total: 0, n: 0 };
        byCat.set(key, { ...cur, total: cur.total + sign * t.amount, n: cur.n + 1 });
      }
      return [group.id, { breakdown: [...byCat.values()].sort((a, b) => b.total - a.total), txs }];
    }),
  );
}
