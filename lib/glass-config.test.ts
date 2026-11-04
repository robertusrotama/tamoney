import { describe, expect, it } from "vitest";
import { glassConfig } from "./glass-config";

describe("glassConfig", () => {
  it("uses the thin material for bars, pills and segments", () => {
    expect(glassConfig("bar", "dark")).toEqual({ material: "thin", quality: "medium", appearance: "dark", refractionMode: "svg" });
    expect(glassConfig("pill", "light").material).toBe("thin");
    expect(glassConfig("segment", "light").material).toBe("thin");
  });

  it("uses regular for cards and thick for panels and the sidebar", () => {
    expect(glassConfig("card", "light").material).toBe("regular");
    expect(glassConfig("panel", "light").material).toBe("thick");
    expect(glassConfig("sidebar", "light").material).toBe("thick");
  });

  it("lowers the map quality for surfaces that change size", () => {
    expect(glassConfig("sidebar", "dark").quality).toBe("low");
    expect(glassConfig("panel", "dark").quality).toBe("low");
    expect(glassConfig("card", "dark").quality).toBe("medium");
  });

  it("passes the appearance through", () => {
    expect(glassConfig("bar", "light").appearance).toBe("light");
    expect(glassConfig("bar", "dark").appearance).toBe("dark");
  });
});
