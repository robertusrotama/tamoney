"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import type { ActionState } from "./state";

const FAILED = { error: "Gagal menghapus notifikasi, coba lagi" };

/** Hides notices for good (survives sign-out and new sessions). Ids come from buildNotifications. */
export async function dismissNotices(ids: string[]): Promise<ActionState> {
  const clean = [...new Set(ids)].filter((id) => id.length > 0 && id.length <= 120).slice(0, 500);
  if (!clean.length) return { ok: true };
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("notification_dismissals").upsert(
    clean.map((notice_id) => ({ user_id: user.id, notice_id })),
    { onConflict: "user_id,notice_id", ignoreDuplicates: true },
  );
  if (error) return FAILED;
  revalidatePath("/", "layout");
  return { ok: true };
}
