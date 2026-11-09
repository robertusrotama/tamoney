"use server";

import { revalidatePath } from "next/cache";
import { walletError } from "@/lib/guards";
import { lotsToShares } from "@/lib/portfolio";
import { getActiveWalletIds } from "@/lib/queries";
import { toOccurredAt } from "@/lib/reports";
import { requireUser } from "@/lib/supabase/server";
import { buySchema, firstError, holdingEditSchema, sellSchema } from "@/lib/validation";
import type { ActionState } from "./state";

const FAILED = { error: "Gagal menyimpan, coba lagi" };
const NOT_FOUND = { error: "Posisi tidak ditemukan" };

/** The RPCs raise Indonesian messages; anything else is a plain failure. */
const rpcError = (message: string) =>
  message.includes("melebihi")
    ? { error: "Jumlah jual melebihi kepemilikan" }
    : message.includes("buying power")
      ? { error: "Dompet buying power sudah diarsipkan" }
      : message.includes("dompet saham")
        ? { error: "Dompet saham tidak valid" }
        : message.includes("posisi")
          ? NOT_FOUND
          : FAILED;

/** Add a stock or buy more of it: the position grows and (unless `held`) buying power pays for it, atomically (holding_buy). */
export async function buyHolding(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = buySchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const b = parsed.data;
  const { supabase } = await requireUser();
  const err = walletError([b.wallet_id], await getActiveWalletIds(supabase));
  if (err) return { error: err };

  const { error } = await supabase.rpc("holding_buy", {
    p_wallet: b.wallet_id,
    p_symbol: b.symbol,
    p_lots: b.lots,
    p_price: b.price,
    p_use_buying_power: b.held !== "1",
    p_occurred_at: toOccurredAt(b.occurred_at),
  });
  if (error) return rpcError(error.message);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Sell lots: the position shrinks and the proceeds go back to buying power (holding_sell). */
export async function sellHolding(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = sellSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const s = parsed.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("holding_sell", { p_holding: s.holding_id, p_lots: s.lots, p_price: s.price, p_occurred_at: toOccurredAt(s.occurred_at) });
  if (error) return rpcError(error.message);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Correct a position (lots, average price): data only, buying power is not touched. */
export async function updateHolding(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = holdingEditSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { id, lots, avg_price } = parsed.data;
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("holdings").update({ shares: lotsToShares(lots), avg_price }).eq("id", id).select("id");
  if (error) return FAILED;
  if (!data?.length) return NOT_FOUND;
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Remove a position: data only, buying power is not touched. */
export async function deleteHolding(id: string): Promise<ActionState> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("holdings").delete().eq("id", id);
  if (error) return FAILED;
  revalidatePath("/", "layout");
  return { ok: true };
}
