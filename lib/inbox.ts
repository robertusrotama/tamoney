import "server-only";
import type { InboxItem } from "@/components/pintasan/InboxList";
import type { Supabase } from "./supabase/server";

/** Bank/e-wallet transactions waiting for the user's approval, newest first. */
export async function getPendingInbox(supabase: Supabase): Promise<InboxItem[]> {
  const { data } = await supabase
    .from("bank_inbox")
    .select("id,sender,raw_text,parsed,kind,amount,merchant,occurred_at,wallet_id,maybe_transfer")
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  return (data ?? []).map((r) => ({ ...r, amount: r.amount === null ? null : Number(r.amount) }));
}
