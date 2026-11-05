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

  it("gives panels and the sidebar a body tint like the old glass-thick, so text stays readable over the scrim", () => {
    expect(glassConfig("panel", "light")).toMatchObject({ tint: "250, 250, 252", tintOpacity: 0.8 });
    expect(glassConfig("panel", "dark")).toMatchObject({ tint: "36, 36, 38", tintOpacity: 0.8 });
    expect(glassConfig("sidebar", "light")).toMatchObject({ tint: "250, 250, 252", tintOpacity: 0.8 });
  });

  it("draws no drop shadow under segmented tabs (elevation 0), and leaves it to the engine elsewhere", () => {
    expect(glassConfig("segment", "light")).toMatchObject({ elevation: 0 });
    expect(glassConfig("segment", "dark")).toMatchObject({ elevation: 0 });
    expect(glassConfig("pill", "light")).not.toHaveProperty("elevation");
  });

  it("leaves the tint to the material on the other surfaces", () => {
    expect(glassConfig("bar", "light")).not.toHaveProperty("tint");
    expect(glassConfig("card", "dark")).not.toHaveProperty("tintOpacity");
  });

  it("passes the appearance through", () => {
    expect(glassConfig("bar", "light").appearance).toBe("light");
    expect(glassConfig("bar", "dark").appearance).toBe("dark");
  });
});
