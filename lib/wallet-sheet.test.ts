import { describe, expect, it } from "vitest";
import { resolveSheetSnap, sheetDetents } from "./wallet-sheet";

describe("sheetDetents", () => {
  it("computes ordered detents for a standard 844px phone viewport", () => {
    const d = sheetDetents(844);
    expect(d.fullY).toBeGreaterThanOrEqual(40);
    expect(d.fullY).toBeLessThan(d.halfY);
    expect(d.halfY).toBeLessThan(d.closeY);
    expect(d.closeY).toBe(844);
  });

  it("keeps fullY < halfY < closeY even on very short or zero viewports", () => {
    for (const h of [0, 180, 360]) {
      const d = sheetDetents(h);
      expect(Number.isFinite(d.fullY)).toBe(true);
      expect(d.fullY).toBeGreaterThanOrEqual(0);
      expect(d.fullY).toBeLessThan(d.halfY);
      expect(d.halfY).toBeLessThan(d.closeY);
    }
  });
});

describe("resolveSheetSnap", () => {
  const detents = sheetDetents(844);

  it("snaps to full on a fast upward flick from half even with small displacement", () => {
    expect(resolveSheetSnap(detents.halfY - 24, -600, detents)).toBe("full");
  });

  it("snaps to half (not close) on a fast downward flick from full", () => {
    expect(resolveSheetSnap(detents.fullY + 30, 600, detents)).toBe("half");
  });

  it("closes on a downward flick from half", () => {
    expect(resolveSheetSnap(detents.halfY + 24, 600, detents)).toBe("close");
  });

  it("closes when dragged slowly past 35% of the gap below halfY", () => {
    const threshold = detents.halfY + (detents.closeY - detents.halfY) * 0.36;
    expect(resolveSheetSnap(threshold, 0, detents)).toBe("close");
  });

  it("snaps to the nearest upper detent when released slowly between full and half", () => {
    const closerToFull = detents.fullY + (detents.halfY - detents.fullY) * 0.3;
    const closerToHalf = detents.fullY + (detents.halfY - detents.fullY) * 0.7;
    expect(resolveSheetSnap(closerToFull, 0, detents)).toBe("full");
    expect(resolveSheetSnap(closerToHalf, 0, detents)).toBe("half");
  });
});
