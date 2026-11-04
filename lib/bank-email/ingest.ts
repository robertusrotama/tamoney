import { createHash } from "node:crypto";
import { z } from "zod";
import { formatRupiah } from "../money";
import type { EmailInput } from "./types";

export const MAX_BODY_BYTES = 20 * 1024;

const schema = z.object({
  pengirim: z.string().trim().min(1),
  subjek: z.string().default(""),
  isi: z.string().trim().min(1),
});

/** Validate the Shortcut's JSON body. */
export function parseEmailBody(body: unknown): { success: true; data: EmailInput } | { success: false; error: string } {
  const r = schema.safeParse(body);
  if (!r.success) return { success: false, error: "Data email tidak lengkap" };
  return { success: true, data: { sender: r.data.pengirim, subject: r.data.subjek, body: r.data.isi } };
}

/** Same email, same hash, whatever the case or spacing. */
export function emailHash(e: EmailInput): string {
  const norm = [e.sender, e.subject, e.body].map((s) => s.toLowerCase().replace(/\s+/g, " ").trim()).join("\n");
  return createHash("sha256").update(norm).digest("hex");
}

export type IngestResult =
  | { error: "token" | "kind" }
  | { status: "duplicate" }
  | { status: "inbox" }
  | { status: "saved"; kind: "income" | "expense"; amount: number; category: string; wallet: string };

/** Plain-text reply: the Shortcut shows it as a notification. */
export function ingestReply(r: IngestResult): { status: number; text: string } {
  if ("error" in r) {
    return r.error === "token"
      ? { status: 401, text: "Token tidak valid atau sudah dicabut." }
      : { status: 422, text: "Email tidak bisa diproses." };
  }
  if (r.status === "duplicate") return { status: 200, text: "Sudah dicatat" };
  if (r.status === "inbox") return { status: 202, text: "Masuk kotak masuk: perlu ditinjau" };
  const label = r.kind === "expense" ? "Pengeluaran" : "Pemasukan";
  return { status: 201, text: `✓ ${label} ${formatRupiah(r.amount)} · ${r.category} · ${r.wallet}` };
}
