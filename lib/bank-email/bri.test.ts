import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bri } from "./bri";
import { parseEmail } from "./index";

const body = readFileSync(new URL("./fixtures/bri-qris-bayar.txt", import.meta.url), "utf8");
const email = { sender: "Bank BRI <BankBRI@bri.co.id>", subject: "Pembelian QRIS Berhasil", body };

describe("bri parser", () => {
  it("reads a QRIS payment", () => {
    expect(bri.parse(email)).toEqual({
      kind: "expense",
      amount: 13000,
      merchant: "ftl gym mampang",
      occurredAt: "2026-11-03T17:17:00+07:00",
      walletHint: "BRI",
      maybeTransfer: false,
    });
  });

  it("is registered for bri.co.id senders", () => {
    expect(parseEmail(email)?.amount).toBe(13000);
  });

  it("returns null for a transaction type it has no sample for", () => {
    const other = body.replace("Jenis Transaksi\tQRIS Bayar", "Jenis Transaksi\tTransfer BI-FAST");
    expect(bri.parse({ ...email, body: other })).toBeNull();
  });

  it("returns null when the amount is missing", () => {
    expect(bri.parse({ ...email, body: body.replace(/Nominal\tRp13\.000\n/, "") })).toBeNull();
  });
});
