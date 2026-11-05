import { describe, expect, it } from "vitest";
import { parseNotif } from "./notif";

const ok = { aplikasi: "BRImo", judul: "Pembayaran QRIS", isi: "Rp25.000 di Kopi Kenangan", diterima: "2026-11-05T14:30:00+07:00", tipe: "expense", jumlah: 25000, merchant: " Kopi Kenangan ", dompet: "BRI" };

describe("parseNotif", () => {
  it("maps the model output to ingest args", () => {
    const r = parseNotif(ok);
    expect(r).toMatchObject({ success: true, ignore: false, data: { sender: "BRImo", kind: "expense", amount: 25000, merchant: "Kopi Kenangan", occurredAt: "2026-11-05T07:30:00.000Z", wallets: ["bri", "brimo"], maybeTransfer: false } });
  });
  it("ignores non-transactions", () => expect(parseNotif({ aplikasi: "Shopee", ada_transaksi: false })).toEqual({ success: true, ignore: true }));
  it("sends transfers to review as maybe-transfer", () => {
    expect(parseNotif({ ...ok, tipe: "Transfer" })).toMatchObject({ data: { kind: "expense", maybeTransfer: true } });
  });
  it("accepts rupiah text and rejects bad amounts and types", () => {
    expect(parseNotif({ ...ok, jumlah: "Rp 25.000" })).toMatchObject({ data: { amount: 25000 } });
    expect(parseNotif({ ...ok, jumlah: 0 }).success).toBe(false);
    expect(parseNotif({ ...ok, jumlah: 12.5 }).success).toBe(false);
    expect(parseNotif({ ...ok, tipe: "x" }).success).toBe(false);
    expect(parseNotif({}).success).toBe(false);
  });
  it("hashes the same notification the same way, a later one differently", () => {
    const h = (o: object) => (parseNotif({ ...ok, ...o }) as { data: { hash: string } }).data.hash;
    expect(h({})).toBe(h({ diterima: "2026-11-05T14:30:40+07:00" }));
    expect(h({})).not.toBe(h({ diterima: "2026-11-05T15:30:00+07:00" }));
  });
});
