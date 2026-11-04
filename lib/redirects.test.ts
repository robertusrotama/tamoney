import { describe, expect, it } from "vitest";
import { redirectUrl } from "./redirects";

describe("redirectUrl", () => {
  it("carries the whole query string over", () => {
    expect(redirectUrl("/", { p: "minggu", d: "2026-11-02" })).toBe("/?p=minggu&d=2026-11-02");
  });

  it("adds no ? for an empty query", () => {
    expect(redirectUrl("/", {})).toBe("/");
  });

  it("puts the extra params first", () => {
    expect(redirectUrl("/rencana", { periode: "2026-10" }, { tab: "budget" })).toBe("/rencana?tab=budget&periode=2026-10");
  });

  it("repeats array values and skips undefined ones", () => {
    expect(redirectUrl("/", { kategori: ["a", "b"], q: undefined })).toBe("/?kategori=a&kategori=b");
  });

  it("lets extra override the same key from the old query", () => {
    expect(redirectUrl("/rencana", { tab: "goals" }, { tab: "budget" })).toBe("/rencana?tab=budget");
  });
});
