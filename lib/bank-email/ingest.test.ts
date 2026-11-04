import { describe, expect, it } from "vitest";
import { emailHash, ingestReply, parseEmailBody } from "./ingest";

describe("parseEmailBody", () => {
  it("trims the body and defaults the subject", () => {
    const r = parseEmailBody({ pengirim: "a@bca.co.id", isi: " hai " });
    expect(r).toEqual({ success: true, data: { sender: "a@bca.co.id", subject: "", body: "hai" } });
  });
  it("needs sender and body", () => {
    expect(parseEmailBody({ pengirim: "a@bca.co.id" }).success).toBe(false);
    expect(parseEmailBody(null).success).toBe(false);
  });
});

describe("emailHash", () => {
  const e = { sender: "a@bca.co.id", subject: "Info", body: "Rp 25.000  di Kopi" };
  it("ignores case and spacing, not content", () => {
    expect(emailHash(e)).toBe(emailHash({ ...e, body: "rp 25.000 di kopi" }));
    expect(emailHash(e)).not.toBe(emailHash({ ...e, body: "Rp 26.000 di Kopi" }));
  });
});

describe("ingestReply", () => {
  it("answers each outcome for the iPhone notification", () => {
    expect(ingestReply({ status: "saved", kind: "expense", amount: 25000, category: "Makan & Minum", wallet: "BCA" })).toEqual({
      status: 201,
      text: "✓ Pengeluaran Rp 25.000 · Makan & Minum · BCA",
    });
    expect(ingestReply({ status: "inbox" })).toEqual({ status: 202, text: "Masuk kotak masuk: perlu ditinjau" });
    expect(ingestReply({ status: "duplicate" })).toEqual({ status: 200, text: "Sudah dicatat" });
    expect(ingestReply({ error: "token" }).status).toBe(401);
    expect(ingestReply({ error: "kind" }).status).toBe(422);
  });
});
