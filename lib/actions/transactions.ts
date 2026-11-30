"use server";

import { revalidatePath } from "next/cache";
import { ATTACH_EXT, attachmentError } from "@/lib/attachments";
import { goalTransferError, walletError } from "@/lib/guards";
import { getActiveWalletIds } from "@/lib/queries";
import { toOccurredAt } from "@/lib/reports";
import { requireUser } from "@/lib/supabase/server";
import { firstError, settleSchema, transferSchema, txSchema } from "@/lib/validation";
import { markAchieved } from "@/lib/goal-progress";
import type { ActionState } from "./state";

type Supabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

/** The row being edited (RLS: only the user's own), or null for a new one. */
async function existing(sb: Supabase, id: FormDataEntryValue | null) {
  if (!id) return null;
  const { data } = await sb.from("transactions").select("wallet_id,to_wallet_id,occurred_at,kind,goal_id,goal_withdraw,attachments").eq("id", String(id)).single();
  return data;
}

async function write(sb: Supabase, id: FormDataEntryValue | null, row: Record<string, unknown>): Promise<ActionState> {
  const { error } = id
    ? await sb.from("transactions").update(row).eq("id", String(id))
    : await sb.from("transactions").insert(row);
  if (error) return { error: "Gagal menyimpan, coba lagi" };
  revalidatePath("/", "layout");
  return { ok: true };
}

const BUCKET = "tx-attachments";

/** Uploads the new files to "<user>/<uuid>.<ext>"; on failure removes what already went up. */
async function upload(sb: Supabase, userId: string, files: File[]): Promise<{ paths: string[]; error?: string }> {
  const paths: string[] = [];
  for (const f of files) {
    const path = `${userId}/${crypto.randomUUID()}.${ATTACH_EXT[f.type]}`;
    const { error } = await sb.storage.from(BUCKET).upload(path, f, { contentType: f.type });
    if (error) {
      await sb.storage.from(BUCKET).remove(paths);
      return { paths: [], error: "Gagal mengunggah lampiran, coba lagi" };
    }
    paths.push(path);
  }
  return { paths };
}

/** A short-lived link to open one of the user's own lampiran. */
export async function attachmentUrl(path: string): Promise<{ url?: string; error?: string }> {
  const { supabase, user } = await requireUser();
  if (!path.startsWith(`${user.id}/`)) return { error: "Lampiran tidak ditemukan" };
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 300);
  return data ? { url: data.signedUrl } : { error: "Lampiran tidak ditemukan" };
}

export async function saveTransaction(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = txSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const t = parsed.data;
  const { supabase, user } = await requireUser();

  const [prev, category, activeWallets] = await Promise.all([
    existing(supabase, fd.get("id")),
    supabase.from("categories").select("kind").eq("id", t.category_id).maybeSingle(),
    getActiveWalletIds(supabase),
  ]);
  if (fd.get("id") && (!prev || prev.kind === "transfer")) return { error: "Transaksi tidak ditemukan" };
  if (category.data?.kind !== t.kind) return { error: "Kategori tidak sesuai jenis transaksi" };
  const err = walletError([t.wallet_id], activeWallets, prev ? [prev.wallet_id] : []);
  if (err) return { error: err };

  // Lampiran: the ones kept (only those the row already has) plus the new files.
  const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  const kept = fd.getAll("keep").map(String).filter((p) => prev?.attachments?.includes(p));
  const fileErr = attachmentError(files, kept.length);
  if (fileErr) return { error: fileErr };
  const up = await upload(supabase, user.id, files);
  if (up.error) return { error: up.error };

  const res = await write(supabase, fd.get("id"), {
    attachments: [...kept, ...up.paths],
    kind: t.kind,
    amount: t.amount,
    wallet_id: t.wallet_id,
    category_id: t.category_id,
    note: t.note,
    owed_amount: t.owed_amount,
    owed_note: t.owed_note,
    occurred_at: toOccurredAt(t.occurred_at, prev?.occurred_at),
    // "Masukkan ke budget bulanan": the form sends budget_period (period id, or "" when unticked) only where it offers it.
    ...(fd.has("budget_period") && { budget_period_id: t.kind === "income" && fd.get("budget_period") ? String(fd.get("budget_period")) : null }),
  });
  // A failed save drops the new files; a good one drops the ones the user removed.
  const gone = res.ok ? ((prev?.attachments ?? []) as string[]).filter((p) => !kept.includes(p)) : up.paths;
  if (gone.length) await supabase.storage.from(BUCKET).remove(gone);
  return res;
}

export async function saveTransfer(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  const [prev, activeWallets] = await Promise.all([existing(supabase, fd.get("id")), getActiveWalletIds(supabase)]);
  // An edited goal transfer stays tagged with its goal (the edit form doesn't post goal_id).
  const goalId = fd.get("goal_id") ? String(fd.get("goal_id")) : (prev?.goal_id ?? null);
  const parsed = transferSchema.safeParse({ ...Object.fromEntries(fd), goal_id: goalId ?? undefined });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const t = parsed.data;

  if (fd.get("id") && prev?.kind !== "transfer") return { error: "Transaksi tidak ditemukan" };
  const err = walletError([t.wallet_id, t.to_wallet_id], activeWallets, prev ? [prev.wallet_id, prev.to_wallet_id] : []);
  if (err) return { error: err };

  // Setor/Tarik on a goal: the transfer must touch the goal's own wallet.
  if (goalId) {
    const { data: goal } = await supabase.from("goals").select("wallet_id,archived_at").eq("id", goalId).maybeSingle();
    if (!goal || goal.archived_at) return { error: "Goal tidak valid" };
    const goalErr = goalTransferError(goal.wallet_id, t.wallet_id, t.to_wallet_id);
    if (goalErr) return { error: goalErr };
  }

  const res = await write(supabase, fd.get("id"), {
    kind: "transfer",
    amount: t.amount,
    wallet_id: t.wallet_id,
    to_wallet_id: t.to_wallet_id,
    note: t.note,
    occurred_at: toOccurredAt(t.occurred_at, prev?.occurred_at),
    ...(goalId && { goal_id: goalId, goal_withdraw: fd.has("goal_withdraw") ? fd.get("goal_withdraw") === "1" : !!prev?.goal_withdraw }),
  });
  if (res.ok && goalId) await markAchieved(supabase, goalId);
  return res;
}

export async function deleteTransaction(id: string): Promise<ActionState> {
  const { supabase } = await requireUser();
  const { data: row } = await supabase.from("transactions").select("reimburses_id,attachments").eq("id", id).maybeSingle();
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) return { error: "Gagal menghapus, coba lagi" };
  if (row?.attachments?.length) await supabase.storage.from(BUCKET).remove(row.attachments);
  // Deleting a friend's payback re-opens what they owe (it shows up in notifications again).
  if (row?.reimburses_id) await supabase.from("transactions").update({ owed_settled_at: null }).eq("id", row.reimburses_id);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** "Sudah dibayar": records the friends' payback into a wallet and closes the owed amount (settle_owed RPC). */
export async function settleOwed(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = settleSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const s = parsed.data;
  const { supabase } = await requireUser();
  const err = walletError([s.wallet_id], await getActiveWalletIds(supabase));
  if (err) return { error: err };
  const { error } = await supabase.rpc("settle_owed", { p_tx: s.tx_id, p_wallet: s.wallet_id, p_occurred_at: toOccurredAt(s.occurred_at), p_amount: typeof s.amount === "number" ? s.amount : null });
  if (error) {
    if (error.message.includes("sudah dibayar")) return { error: "Sudah ditandai dibayar" };
    if (error.message.includes("nominal belum diisi")) return { error: "Isi nominal yang dibayar" };
    if (error.message.includes("melebihi total")) return { error: "Yang dibayar melebihi total" };
    return { error: "Gagal menyimpan, coba lagi" };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** "Abaikan": clears the owed tag on an expense without recording a payback transaction. */
export async function dismissOwed(txId: string): Promise<ActionState> {
  if (!txId || !/^[0-9a-f-]{36}$/i.test(txId)) return { error: "Transaksi tidak valid" };
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("transactions")
    .update({ owed_amount: null, owed_note: null, owed_settled_at: null })
    .eq("id", txId)
    .is("owed_settled_at", null);
  if (error) return { error: "Gagal menyimpan, coba lagi" };
  revalidatePath("/", "layout");
  return { ok: true };
}
