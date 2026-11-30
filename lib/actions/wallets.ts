"use server";

import { revalidatePath } from "next/cache";
import { decryptCard, encryptCard, type CardData } from "@/lib/card-crypto";
import { stockRetypeError } from "@/lib/guards";
import { requireUser } from "@/lib/supabase/server";
import { isLoan, storedBalance } from "@/lib/wallet-groups";
import { cardSchema, firstError, walletSchema } from "@/lib/validation";
import type { ActionState } from "./state";

const SAVE_FAILED = { error: "Gagal menyimpan, coba lagi" };
const CARD_TYPES = ["bank", "credit"];

/** Card columns for this save: encrypted new details, cleared, or untouched (undefined). */
function cardColumns(fd: FormData, type: string): { card_enc: string | null; card_last4: string | null } | { error: string } | undefined {
  if (!CARD_TYPES.includes(type) || fd.get("card_clear") === "1") return { card_enc: null, card_last4: null };
  if (!String(fd.get("card_number") ?? "").trim()) return undefined; // left empty = keep what is stored
  const card = cardSchema.safeParse(Object.fromEntries(fd));
  if (!card.success) return { error: firstError(card.error) };
  try {
    return { card_enc: encryptCard(card.data), card_last4: card.data.number.slice(-4) };
  } catch {
    return { error: "Penyimpanan kartu belum dikonfigurasi" };
  }
}

export async function saveWallet(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = walletSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  // Loan wallets are asked for "terpakai": the balance is stored as minus that, and only they carry a limit.
  const { balance: input, credit_limit, ...fields } = parsed.data;
  const balance = storedBalance(fields.type, input);
  const limit = isLoan(fields.type) ? credit_limit : null;
  const card = cardColumns(fd, fields.type);
  if (card && "error" in card) return card;
  const { supabase } = await requireUser();
  const id = fd.get("id");

  if (id) {
    const [prev, bal, funds] = await Promise.all([
      supabase.from("wallets").select("type").eq("id", String(id)).maybeSingle(),
      supabase.from("wallet_balances").select("balance").eq("wallet_id", String(id)).maybeSingle(),
      supabase.from("wallets").select("id", { count: "exact", head: true }).eq("funding_wallet_id", String(id)),
    ]);
    if (prev.data) {
      const blocked = stockRetypeError({ prevType: prev.data.type, newType: fields.type, balance: Number(bal.data?.balance ?? 0), fundsStock: !!funds.count });
      if (blocked) return { error: blocked };
    }
  }

  // Investasi Aktif: buying power is another of the user's active wallets that holds money (not a loan, not another stock wallet).
  if (fields.type === "stock") {
    const { data: f } = await supabase.from("wallets").select("type,archived_at").eq("id", fields.funding_wallet_id!).maybeSingle();
    if (!f || f.archived_at || f.type === "stock" || isLoan(f.type)) return { error: "Dompet buying power tidak valid" };
  } else if (id) {
    // Moving a wallet that still has positions away from Investasi Aktif would orphan them.
    const { count } = await supabase.from("holdings").select("id", { count: "exact", head: true }).eq("wallet_id", String(id));
    if (count) return { error: "Hapus saham di dompet ini dulu" };
  }

  if (!id) {
    const { error } = await supabase.from("wallets").insert({ ...fields, ...card, credit_limit: limit, initial_balance: balance });
    if (error) return SAVE_FAILED;
  } else {
    const { error } = await supabase.from("wallets").update({ ...fields, ...card, credit_limit: limit }).eq("id", String(id));
    if (error) return SAVE_FAILED;
    // The edited balance is the wallet's current one; the RPC logs old → new and moves initial_balance by the gap.
    if (fd.get("balance") !== null) {
      const res = await supabase.rpc("set_wallet_balance", { p_wallet: String(id), p_balance: balance });
      if (res.error) return SAVE_FAILED;
    }
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setWalletArchived(id: string, archived: boolean): Promise<ActionState> {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("wallets")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return SAVE_FAILED;
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Permanent delete. Only a wallet nothing refers to (no transactions, bills, goals, holdings): the foreign keys refuse otherwise. */
export async function deleteWallet(id: string): Promise<ActionState> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("wallets").delete().eq("id", id);
  if (error) {
    return error.code === "23503"
      ? { error: "Dompet ini masih punya transaksi, tagihan, target, atau saham. Arsipkan saja." }
      : SAVE_FAILED;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Dompet drag-to-sort: `ids` are the wallets of one tab in their new order. Others keep their own numbers (tabs are sorted apart). */
export async function reorderWallets(ids: string[]): Promise<ActionState> {
  if (!Array.isArray(ids) || ids.length > 100 || !ids.every((x) => typeof x === "string")) return SAVE_FAILED;
  const { supabase } = await requireUser();
  const results = await Promise.all(ids.map((id, i) => supabase.from("wallets").update({ sort_order: i }).eq("id", id)));
  if (results.some((r) => r.error)) return SAVE_FAILED;
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Full card details for the owner only (RLS), decrypted on the server for the "show" eye in the card modal. */
export async function revealCard(id: string): Promise<{ card?: CardData; error?: string }> {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("wallets").select("card_enc").eq("id", id).maybeSingle();
  if (!data?.card_enc) return { error: "Kartu tidak ditemukan" };
  try {
    return { card: decryptCard(data.card_enc) };
  } catch {
    return { error: "Kartu tidak bisa dibuka" };
  }
}
