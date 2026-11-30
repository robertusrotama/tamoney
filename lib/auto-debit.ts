import type { Supabase } from "@/lib/supabase/server";

const TTL_MS = 60_000;
const lastRun = new Map<string, number>();

/**
 * Records the auto-debit bills that came due. The layout re-renders after every save, and bills fall due by the day,
 * so a run within the last minute for the same user is skipped (it would only add a round trip to every save).
 */
export async function processAutoDebits(supabase: Supabase, userId: string) {
  const now = Date.now();
  if (now - (lastRun.get(userId) ?? 0) < TTL_MS) return;
  lastRun.set(userId, now);
  await supabase.rpc("process_auto_debits");
}
