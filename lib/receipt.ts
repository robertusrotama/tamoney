import "server-only";
import { generateText, Output } from "ai";
import { z } from "zod";
import type { Category, Wallet } from "./types";

// Vision + structured output, cheapest Claude on AI Gateway; override with AI_GATEWAY_MODEL.
const MODEL = process.env.AI_GATEWAY_MODEL ?? "anthropic/claude-haiku-5.5";

const schema = z.object({
  found: z.boolean().describe("false when the image is not a receipt, invoice or payment/transfer proof"),
  kind: z.enum(["expense", "income", "transfer"]),
  amount: z.number().int().nonnegative().describe("total paid or received, whole rupiah"),
  date: z.string().nullable().describe("transaction date YYYY-MM-DD, null if not visible"),
  note: z.string().describe("short Indonesian note: merchant or counterpart + what it was, max 60 characters"),
  categoryId: z.string().nullable(),
  walletId: z.string().nullable().describe("wallet the money left (expense, transfer) or arrived in (income)"),
  toWalletId: z.string().nullable().describe("transfer only: the user's wallet that received the money"),
});

export type ReceiptRead = z.infer<typeof schema>;

/** Reads a receipt or payment screenshot into a draft transaction. Ids not in the user's lists are dropped. */
export async function readReceipt(
  image: Uint8Array,
  mediaType: string,
  ctx: { categories: Category[]; wallets: Wallet[]; today: string },
): Promise<ReceiptRead> {
  const list = (rows: string[]) => rows.join("\n") || "-";
  const prompt = `Kamu membaca struk belanja, invoice, atau screenshot bukti pembayaran/transfer Indonesia (BRImo, BCA mobile, Livin, GoPay, OVO, ShopeePay, DANA, QRIS, struk kasir, e-commerce).
Hari ini ${ctx.today} (WIB). Uang selalu dalam rupiah utuh: "Rp 25.000" = 25000.

Kategori milik user (id | nama | jenis):
${list(ctx.categories.map((c) => `${c.id} | ${c.name} | ${c.kind}`))}

Dompet milik user (id | nama | jenis):
${list(ctx.wallets.map((w) => `${w.id} | ${w.name} | ${w.type}`))}

Aturan:
- kind: "expense" untuk belanja/bayar/kirim ke orang lain; "income" kalau user menerima uang; "transfer" hanya kalau uang pindah antar dua dompet milik user (mis. top up GoPay dari BRI).
- amount: total akhir yang dibayar/diterima (termasuk biaya admin kalau ikut terpotong).
- walletId: dompet yang cocok dengan aplikasi/bank di gambar (screenshot BRImo → dompet BRI). null kalau tidak yakin.
- categoryId: kategori paling cocok dengan jenis yang sama (expense/income); null untuk transfer atau kalau tidak ada yang cocok.
- note: singkat, mis. "Indomaret - belanja harian" atau "Transfer ke Budi".
- Kalau gambar bukan struk atau bukti transaksi: found=false, amount=0.`;

  const { output } = await generateText({
    model: MODEL,
    output: Output.object({ schema }),
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "file", mediaType, data: image },
        ],
      },
    ],
  });

  const walletIds = new Set(ctx.wallets.map((w) => w.id));
  const category = ctx.categories.find((c) => c.id === output.categoryId);
  return {
    ...output,
    date: output.date && /^\d{4}-\d{2}-\d{2}$/.test(output.date) && output.date <= ctx.today ? output.date : null,
    note: output.note.slice(0, 200),
    categoryId: category && category.kind === output.kind ? category.id : null,
    walletId: output.walletId && walletIds.has(output.walletId) ? output.walletId : null,
    toWalletId: output.toWalletId && walletIds.has(output.toWalletId) && output.toWalletId !== output.walletId ? output.toWalletId : null,
  };
}
