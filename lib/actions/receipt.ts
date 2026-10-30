"use server";

import { keywordCategory, predict, train } from "@/lib/categorize";
import { getCategories, getWallets } from "@/lib/queries";
import { parseReceiptText, type ReceiptDraft } from "@/lib/receipt-text";
import { todayWib } from "@/lib/reports";
import { requireUser } from "@/lib/supabase/server";

/**
 * Catat → Tempel teks struk: the text comes from iPhone Live Text (Shortcut "Extract Text from Image").
 * Rules read amount, date, shop and wallet; the category is learned from the user's own past notes.
 * Nothing is saved here.
 */
export async function readReceiptText(text: string): Promise<{ draft?: ReceiptDraft; error?: string }> {
  if (typeof text !== "string" || !text.trim()) return { error: "Clipboard kosong. Salin teks struknya dulu." };
  const { supabase } = await requireUser();
  const [categories, wallets, history] = await Promise.all([
    getCategories(supabase),
    getWallets(supabase),
    supabase
      .from("transactions")
      .select("note,category_id")
      .not("note", "is", null)
      .not("category_id", "is", null)
      .order("occurred_at", { ascending: false })
      .limit(1000),
  ]);

  const read = parseReceiptText(text.slice(0, 5000), wallets, todayWib());
  if (!read) return { error: "Tidak menemukan nominal di teks ini" };

  const allowed = new Set(categories.filter((c) => c.kind === read.kind).map((c) => c.id));
  const model = train((history.data ?? []).map((r) => ({ text: r.note as string, categoryId: r.category_id as string })));
  const guess =
    read.kind === "transfer"
      ? null
      : (predict(model, `${read.note}\n${text}`, allowed) ?? (read.kind === "expense" ? keywordCategory(text, categories) : null));
  return { draft: { ...read, categoryId: guess && allowed.has(guess) ? guess : null } };
}
