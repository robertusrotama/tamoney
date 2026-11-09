import type { Category } from "./types";

/** With no category picked: food for expenses (the most common), salary for income. Picking one of these also sets that category. */
export const DEFAULT_ICON = { expense: "restaurant", income: "payments" } as const;

/** Catatan chips: the picked category's subcategories (Pengaturan → Kategori), or the default category's while none is picked. */
export const noteSuggestions = (picked: Category | undefined, options: Category[], kind: "expense" | "income") =>
  (picked ?? options.find((c) => c.icon === DEFAULT_ICON[kind]))?.subcategories.map((s) => s.name) ?? [];

/** Catatan chips for a transfer between your own wallets. */
export const TRANSFER_NOTES = ["Top up", "Transfer uang", "Tarik tunai", "Setor tunai", "Bayar utang"];
