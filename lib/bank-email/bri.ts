import { amountFromText } from "./amount";
import { jakartaIso, normalizeMerchant } from "./merchant";
import type { BankParser } from "./types";

// Written from a real BRImo "Pembelian QRIS Berhasil" email; other BRImo transaction types are not parsed yet.
const field = (body: string, label: string) => body.match(new RegExp(`^${label}[\\t ]+(.+)$`, "m"))?.[1].trim();

export const bri: BankParser = {
  domains: ["bri.co.id"],
  parse({ body }) {
    if (field(body, "Jenis Transaksi") !== "QRIS Bayar") return null;
    const amount = amountFromText(field(body, "Nominal") ?? "");
    const merchant = field(body, "Nama Merchant");
    if (amount === null || !merchant) return null;

    const t = field(body, "Tanggal Transaksi")?.match(/^(\d{1,2}) (\w+) (\d{4}), (\d{2})[.:](\d{2})/);
    let occurredAt: string | null = null;
    if (t) {
      try {
        occurredAt = jakartaIso(Number(t[1]), t[2], Number(t[3]), Number(t[4]), Number(t[5]));
      } catch {}
    }
    return { kind: "expense", amount, merchant: normalizeMerchant(merchant), occurredAt, walletHint: "BRI", maybeTransfer: false };
  },
};
