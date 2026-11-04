import { describe, expect, it } from "vitest";
import { planTab } from "./plan-tab";

describe("planTab", () => {
  it("accepts the three tabs", () => {
    expect(planTab("budget")).toBe("budget");
    expect(planTab("goals")).toBe("goals");
    expect(planTab("tagihan")).toBe("tagihan");
  });

  it("falls back to Budget for anything else", () => {
    expect(planTab(undefined)).toBe("budget");
    expect(planTab(null)).toBe("budget");
    expect(planTab("")).toBe("budget");
    expect(planTab("x")).toBe("budget");
  });
});
