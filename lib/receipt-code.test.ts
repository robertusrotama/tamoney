import { describe, expect, it } from "vitest";
import { barcodeBars, receiptMeta } from "./receipt-code";

describe("receiptMeta", () => {
  it("formats WIB timestamp, short code, and serial deterministically", () => {
    const now = new Date("2026-11-30T12:24:00Z"); // 19:24 WIB
    const a = receiptMeta({ kind: "expense", amount: 35_000, date: "2026-11-30", now });
    const b = receiptMeta({ kind: "expense", amount: 35_000, date: "2026-11-30", now });

    expect(a).toEqual(b);
    expect(a.stamp).toBe("30.11.2026 19:24");
    expect(a.code).toMatch(/^TM-\d{4}$/);
    expect(a.serial).toBe(`TM-261130-1924-${a.code.slice(3)}`);
  });

  it("produces distinct codes for different transactions at the same timestamp", () => {
    const now = new Date("2026-11-30T12:24:00Z");
    const a = receiptMeta({ kind: "expense", amount: 35_000, now });
    const b = receiptMeta({ kind: "income", amount: 500_000, now });
    expect(a.code).not.toBe(b.code);
  });
});

describe("barcodeBars", () => {
  it("generates deterministic non-overlapping bars within target width", () => {
    const bars = barcodeBars("TM-261130-1924-4821", 220);
    expect(bars.length).toBeGreaterThan(20);
    expect(bars).toEqual(barcodeBars("TM-261130-1924-4821", 220));

    let prevEnd = -1;
    for (const bar of bars) {
      expect(bar.w).toBeGreaterThan(0);
      expect(bar.x).toBeGreaterThan(prevEnd);
      expect(bar.x + bar.w).toBeLessThanOrEqual(220.001);
      prevEnd = bar.x + bar.w;
    }
  });

  it("handles empty serial safely", () => {
    const bars = barcodeBars("", 200);
    expect(bars.length).toBeGreaterThan(0);
  });
});
