import { describe, expect, it } from "vitest";
import { isMarketOpen } from "./market-hours";

// WIB = UTC+7; 2026-11-09 is a Monday.
const at = (iso: string) => new Date(iso);

describe("isMarketOpen", () => {
  it("is open on a weekday inside 09:00–16:15 WIB", () => {
    expect(isMarketOpen(at("2026-11-09T03:00:00Z"))).toBe(true); // 10:00
    expect(isMarketOpen(at("2026-11-09T02:00:00Z"))).toBe(true); // 09:00
    expect(isMarketOpen(at("2026-11-09T09:15:00Z"))).toBe(true); // 16:15
  });
  it("is closed before and after", () => {
    expect(isMarketOpen(at("2026-11-09T01:59:00Z"))).toBe(false); // 08:59
    expect(isMarketOpen(at("2026-11-09T09:16:00Z"))).toBe(false); // 16:16
  });
  it("is closed on the weekend", () => {
    expect(isMarketOpen(at("2026-11-14T03:00:00Z"))).toBe(false); // Sat
    expect(isMarketOpen(at("2026-11-15T03:00:00Z"))).toBe(false); // Sun
  });
  it("uses the WIB day, not the UTC day", () => {
    expect(isMarketOpen(at("2026-11-13T18:00:00Z"))).toBe(false); // Fri 18:00Z = Sat 01:00 WIB
  });
});
