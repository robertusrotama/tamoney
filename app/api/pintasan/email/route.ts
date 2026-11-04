import { createClient } from "@supabase/supabase-js";
import { parseEmail } from "@/lib/bank-email";
import { emailHash, ingestReply, MAX_BODY_BYTES, parseEmailBody, type IngestResult } from "@/lib/bank-email/ingest";

const reply = (status: number, text: string) =>
  new Response(text, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

/** POST from the iPhone Shortcut (Automation: email received). Auth: `Authorization: Bearer tm_…`. */
export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(tm_\S+)$/i)?.[1];
  if (!token) return reply(401, "Token tidak ada. Tambahkan header Authorization: Bearer <token>.");

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return reply(413, "Email terlalu besar.");
  let json: unknown = null;
  try {
    json = JSON.parse(raw);
  } catch {}
  const parsed = parseEmailBody(json);
  if (!parsed.success) return reply(422, parsed.error);
  const email = parsed.data;
  const tx = parseEmail(email);

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("pintasan_email_ingest", {
    p_token: token,
    p_hash: emailHash(email),
    p_sender: email.sender,
    p_raw: `${email.subject}\n${email.body}`,
    p_kind: tx?.kind ?? null,
    p_amount: tx?.amount ?? null,
    p_merchant: tx?.merchant ?? null,
    p_occurred_at: tx?.occurredAt ?? null,
    p_wallets: tx?.walletHint ? [tx.walletHint.toLowerCase()] : [],
    p_maybe_transfer: tx?.maybeTransfer ?? false,
  });
  if (error) return reply(500, "Gagal menyimpan, coba lagi.");

  const out = ingestReply(data as IngestResult);
  return reply(out.status, out.text);
}
