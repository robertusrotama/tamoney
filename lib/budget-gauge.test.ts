import { describe, expect, it } from "vitest";
import { buildGaugeSegments, filledTicks } from "./budget-gauge";

describe("buildGaugeSegments", () => {
  it("returns empty when all spending is zero", () => {
    expect(buildGaugeSegments([{ id: "a", name: "A", used: 0, color: "#000" }])).toEqual([]);
  });

  it("caps at 5 segments by merging tail into Lainnya", () => {
    const segs = buildGaugeSegments([
      { id: "1", name: "Satu", used: 100, color: "#111" },
      { id: "2", name: "Dua", used: 500, color: "#222" },
      { id: "3", name: "Tiga", used: 300, color: "#333" },
      { id: "4", name: "Empat", used: 400, color: "#444" },
      { id: "5", name: "Lima", used: 200, color: "#555" },
      { id: "6", name: "Enam", used: 50, color: "#666" },
    ]);
    expect(segs).toHaveLength(5);
    expect(segs.slice(0, 4).map((s) => s.id)).toEqual(["2", "4", "3", "5"]);
    expect(segs[4]).toMatchObject({ id: null, name: "Lainnya", used: 150 });
  });

  it("spans cleanly within [-180, 0] with non-overlapping gaps", () => {
    const segs = buildGaugeSegments([
      { id: "a", name: "A", used: 600, color: "#111" },
      { id: "b", name: "B", used: 300, color: "#222" },
      { id: "c", name: "C", used: 100, color: "#333" },
    ]);
    expect(segs[0].startDeg).toBeGreaterThan(-180);
    expect(segs[2].endDeg).toBeLessThan(0);
    expect(segs[1].startDeg).toBeGreaterThan(segs[0].endDeg);
    expect(segs[2].startDeg).toBeGreaterThan(segs[1].endDeg);
  });
});

describe("filledTicks", () => {
  it("maps percentage to tick count cleanly", () => {
    expect(filledTicks(0, 28)).toBe(0);
    expect(filledTicks(1, 28)).toBe(1);
    expect(filledTicks(50, 28)).toBe(14);
    expect(filledTicks(100, 28)).toBe(28);
    expect(filledTicks(140, 28)).toBe(28);
  });
});
