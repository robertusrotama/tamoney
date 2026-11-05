import { createClient } from "@supabase/supabase-js";
import { ingestReply, MAX_BODY_BYTES, type IngestResult } from "@/lib/bank-email/ingest";
import { parseNotif } from "@/lib/bank-email/notif";

const reply = (status: number, text: string) =>
  new Response(text, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

/** POST from the iPhone Shortcut (Automation: notification received). Auth: `Authorization: Bearer tm_…`. */
export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(tm_\S+)$/i)?.[1];
  if (!token) return reply(401, "Token tidak ada. Tambahkan header Authorization: Bearer <token>.");

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return reply(413, "Notifikasi terlalu besar.");
  let json: unknown = null;
  try {
    json = JSON.parse(raw);
  } catch {}
  const parsed = parseNotif(json);
  if (!parsed.success) return reply(422, parsed.error);
  if (parsed.ignore) return reply(200, "Bukan transaksi, diabaikan");
  const n = parsed.data;

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  // Same ingest as the email route: known merchant + clear wallet records itself, everything else waits for approval.
  const { data, error } = await supabase.rpc("pintasan_email_ingest", {
    p_token: token,
    p_hash: n.hash,
    p_sender: n.sender,
    p_raw: n.raw,
    p_kind: n.kind,
    p_amount: n.amount,
    p_merchant: n.merchant,
    p_occurred_at: n.occurredAt,
    p_wallets: n.wallets,
    p_maybe_transfer: n.maybeTransfer,
  });
  if (error) return reply(500, "Gagal menyimpan, coba lagi.");

  const out = ingestReply(data as IngestResult);
  return reply(out.status, out.text);
}
