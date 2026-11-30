import { describe, expect, it } from "vitest";
import { homeTab } from "./home-tab";

describe("homeTab", () => {
  it("defaults to riwayat when tab is missing or unknown", () => {
    expect(homeTab(null)).toBe("riwayat");
    expect(homeTab(undefined)).toBe("riwayat");
    expect(homeTab("")).toBe("riwayat");
    expect(homeTab("unknown")).toBe("riwayat");
  });

  it("returns dashboard only when explicitly selected", () => {
    expect(homeTab("dashboard")).toBe("dashboard");
    expect(homeTab("riwayat")).toBe("riwayat");
  });
});
