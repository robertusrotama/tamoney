import { describe, expect, it } from "vitest";
import { amountFromText } from "./amount";
import { jakartaIso, normalizeMerchant } from "./merchant";
import { parseEmail } from "./index";

describe("amountFromText", () => {
  it("reads Rp/IDR amounts with dot thousands", () => {
    expect(amountFromText("Rp 1.250.000,00")).toBe(1250000);
    expect(amountFromText("IDR 25.000")).toBe(25000);
    expect(amountFromText("Rp25.000")).toBe(25000);
  });
  it("rejects missing, zero and non-zero cents", () => {
    expect(amountFromText("tanpa angka")).toBeNull();
    expect(amountFromText("Rp 0")).toBeNull();
    expect(amountFromText("Rp 1.234,56")).toBeNull();
  });
});

describe("normalizeMerchant", () => {
  it("lower-cases, collapses spaces and drops channel prefixes", () => {
    expect(normalizeMerchant("  QRIS  Kopi   Kenangan ")).toBe("kopi kenangan");
    expect(normalizeMerchant("TRF Budi")).toBe("budi");
  });
});

describe("jakartaIso", () => {
  it("builds a +07:00 timestamp", () => {
    expect(jakartaIso(4, "Nov", 2026, 13, 5)).toBe("2026-11-04T13:05:00+07:00");
  });
  it("knows Indonesian and English month names", () => {
    expect(jakartaIso(1, "Agu", 2026, 0, 0)).toBe("2026-08-01T00:00:00+07:00");
    expect(jakartaIso(1, "Aug", 2026, 0, 0)).toBe("2026-08-01T00:00:00+07:00");
  });
});

describe("parseEmail", () => {
  it("returns null for an unknown sender", () => {
    expect(parseEmail({ sender: "x@tak-dikenal.com", subject: "", body: "Rp 10.000" })).toBeNull();
  });
});
