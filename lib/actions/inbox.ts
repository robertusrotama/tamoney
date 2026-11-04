"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import type { ActionState } from "./state";

const uuid = z.uuid();
const fail: ActionState = { error: "Gagal menyimpan, coba lagi" };

function done(): ActionState {
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Saves a reviewed inbox item as income/expense; also teaches merchant_rules. */
export async function saveInboxItem(input: { id: string; kind: "income" | "expense"; walletId: string; categoryId: string }): Promise<ActionState> {
  const ok = uuid.safeParse(input.id).success && uuid.safeParse(input.walletId).success && uuid.safeParse(input.categoryId).success;
  if (!ok || (input.kind !== "income" && input.kind !== "expense")) return fail;
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("bank_inbox_save", {
    p_id: input.id,
    p_kind: input.kind,
    p_wallet: input.walletId,
    p_to_wallet: null,
    p_category: input.categoryId,
  });
  return error ? fail : done();
}

/** Saves an inbox item as a transfer between two of the user's wallets. */
export async function saveInboxTransfer(input: { id: string; walletId: string; toWalletId: string }): Promise<ActionState> {
  const ok = uuid.safeParse(input.id).success && uuid.safeParse(input.walletId).success && uuid.safeParse(input.toWalletId).success;
  if (!ok) return fail;
  if (input.walletId === input.toWalletId) return { error: "Dompet asal dan tujuan harus berbeda" };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("bank_inbox_save", {
    p_id: input.id,
    p_kind: "transfer",
    p_wallet: input.walletId,
    p_to_wallet: input.toWalletId,
    p_category: null,
  });
  return error ? fail : done();
}

export async function dismissInboxItem(id: string): Promise<ActionState> {
  if (!uuid.safeParse(id).success) return fail;
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("bank_inbox")
    .update({ status: "dismissed", reviewed_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "pending");
  return error ? fail : done();
}
