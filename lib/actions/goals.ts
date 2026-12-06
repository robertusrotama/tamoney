"use server";

import { revalidatePath } from "next/cache";
import { walletError } from "@/lib/guards";
import { getActiveWalletIds } from "@/lib/queries";
import { requireUser } from "@/lib/supabase/server";
import { GOAL_ICON_QUERY, searchUnsplash } from "@/lib/unsplash";
import { firstError, goalSchema } from "@/lib/validation";
import { markAchieved } from "@/lib/goal-progress";
import type { ActionState } from "./state";

const FAILED = { error: "Gagal menyimpan, coba lagi" };

async function pickDefaultCover(name: string, icon: string): Promise<string | null> {
  const byName = await searchUnsplash(name, 1);
  if (byName[0]?.url) return byName[0].url;
  const fallbackQuery = GOAL_ICON_QUERY[icon] ?? "minimalist landscape";
  const byIcon = await searchUnsplash(fallbackQuery, 1);
  return byIcon[0]?.url ?? null;
}

export async function saveGoal(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = goalSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const g = parsed.data;
  const { supabase } = await requireUser();
  const id = fd.get("id");

  const prev = id ? (await supabase.from("goals").select("wallet_id,source_wallet_id").eq("id", String(id)).maybeSingle()).data : null;
  if (id && !prev) return { error: "Goal tidak ditemukan" };
  const wallets = [g.wallet_id, g.source_wallet_id].filter(Boolean) as string[];
  const err = walletError(wallets, await getActiveWalletIds(supabase), prev ? ([prev.wallet_id, prev.source_wallet_id].filter(Boolean) as string[]) : []);
  if (err) return { error: err };

  const cover_url = g.cover_url ?? (!id ? await pickDefaultCover(g.name, g.icon) : null);

  // A target raised above what is saved re-opens the goal; markAchieved sets it again when reached.
  const row = { ...g, cover_url, achieved_at: null };
  const { data, error } = id
    ? await supabase.from("goals").update(row).eq("id", String(id)).select("id").single()
    : await supabase.from("goals").insert(row).select("id").single();
  if (error) return FAILED;
  await markAchieved(supabase, data.id);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setGoalArchived(id: string, archived: boolean): Promise<ActionState> {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("goals")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return FAILED;
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteGoal(id: string): Promise<ActionState> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("goals").delete().eq("id", id);
  if (error?.code === "23503") {
    const { error: arcErr } = await supabase.from("goals").update({ archived_at: new Date().toISOString() }).eq("id", id);
    if (arcErr) return FAILED;
  } else if (error) {
    return FAILED;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
