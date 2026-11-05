import { z } from "zod";
import { parseRupiah } from "../money";
import { emailHash } from "./ingest";

const schema = z.object({
  aplikasi: z.string().trim().min(1),
  judul: z.string().default(""),
  isi: z.string().default(""),
  diterima: z.string().optional(),
  ada_transaksi: z.boolean().default(true),
  tipe: z.string().default(""),
  jumlah: z.union([z.string(), z.number()]).optional(),
  merchant: z.string().default(""),
  dompet: z.string().default(""),
  mungkin_transfer: z.boolean().default(false),
});

/** What the Shortcut's on-device model extracted from one push notification, ready for pintasan_email_ingest. */
export type NotifTx = {
  sender: string;
  raw: string;
  hash: string;
  kind: "income" | "expense";
  amount: number;
  merchant: string | null;
  occurredAt: string | null;
  wallets: string[];
  maybeTransfer: boolean;
};

export type NotifParsed = { success: true; ignore: true } | { success: true; ignore: false; data: NotifTx } | { success: false; error: string };

/** Validate the Shortcut's JSON. `ada_transaksi: false` (OTP, promo…) is accepted and ignored. */
export function parseNotif(body: unknown): NotifParsed {
  const r = schema.safeParse(body);
  if (!r.success) return { success: false, error: "Data notifikasi tidak lengkap" };
  const n = r.data;
  if (!n.ada_transaksi) return { success: true, ignore: true };

  const tipe = n.tipe.trim().toLowerCase();
  if (tipe !== "expense" && tipe !== "income" && tipe !== "transfer") return { success: false, error: "Tipe harus expense, income, atau transfer" };
  const amount = typeof n.jumlah === "number" ? n.jumlah : parseRupiah(n.jumlah ?? "");
  if (amount === null || !Number.isInteger(amount) || amount < 1 || amount > 1_000_000_000_000) return { success: false, error: "Nominal tidak valid" };

  const at = n.diterima ? new Date(n.diterima) : null;
  const occurredAt = at && !Number.isNaN(at.getTime()) ? at.toISOString() : null;
  const minute = occurredAt?.slice(0, 16) ?? "";
  const hints = [n.dompet, n.aplikasi].map((s) => s.trim().toLowerCase()).filter(Boolean);

  return {
    success: true,
    ignore: false,
    data: {
      sender: n.aplikasi,
      raw: `${n.judul}\n${n.isi}`.trim(),
      hash: emailHash({ sender: n.aplikasi, subject: n.judul, body: `${n.isi}\n${minute}` }),
      // A transfer's direction is unclear: it goes to review as "maybe transfer", the user decides there.
      kind: tipe === "income" ? "income" : "expense",
      amount,
      merchant: n.merchant.trim().slice(0, 100) || null,
      occurredAt,
      wallets: [...new Set(hints)],
      maybeTransfer: n.mungkin_transfer || tipe === "transfer",
    },
  };
}
