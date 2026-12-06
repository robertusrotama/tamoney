import { describe, expect, it } from "vitest";
import { circularStackSlot, resolveSheetSnap, sheetDetents, snapTargetY, STACK_STEP, stackCardTarget } from "./wallet-sheet";

describe("sheetDetents", () => {
  it("computes ordered detents for a standard 844px phone viewport", () => {
    const d = sheetDetents(844);
    expect(d.fullY).toBeGreaterThanOrEqual(40);
    expect(d.fullY).toBeLessThan(d.halfY);
    expect(d.halfY).toBeLessThan(d.closeY);
    expect(d.closeY).toBe(844);
  });

  it("pushes halfY below minHalfY so the sheet keeps a clean gap below the active card", () => {
    const d = sheetDetents(844, 468);
    expect(d.halfY).toBe(468);
    expect(d.halfY).toBeLessThan(d.closeY - 160);
  });

  it("caps halfY on short screens so at least 160px of the sheet stays visible", () => {
    const d = sheetDetents(600, 520);
    expect(d.halfY).toBe(440);
    expect(d.halfY).toBeGreaterThan(d.fullY);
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

describe("circularStackSlot", () => {
  it("wraps behind cards infinitely when the top card (index 0) is picked", () => {
    // 5 cards: picking index 0 puts card 4 directly behind (slot 1) and card 3 behind that (slot 0)
    expect(circularStackSlot(0, 0, 5)).toEqual({ role: "active", slot: 2, zIndex: 7, visible: true, depth: 0 });
    expect(circularStackSlot(4, 0, 5)).toEqual({ role: "peek", slot: 1, zIndex: 6, visible: true, depth: 1 });
    expect(circularStackSlot(3, 0, 5)).toEqual({ role: "peek", slot: 0, zIndex: 5, visible: true, depth: 2 });
    expect(circularStackSlot(1, 0, 5)).toMatchObject({ role: "hidden", visible: false });
    expect(circularStackSlot(2, 0, 5)).toMatchObject({ role: "hidden", visible: false });
  });

  it("handles 2-card and 1-card stacks cleanly", () => {
    expect(circularStackSlot(0, 0, 2)).toEqual({ role: "active", slot: 1, zIndex: 4, visible: true, depth: 0 });
    expect(circularStackSlot(1, 0, 2)).toEqual({ role: "peek", slot: 0, zIndex: 3, visible: true, depth: 1 });
    expect(circularStackSlot(0, 0, 1)).toEqual({ role: "active", slot: 0, zIndex: 3, visible: true, depth: 0 });
  });
});

describe("stackCardTarget", () => {
  it("uses compact STACK_STEP (58px) and keeps clean peek separation when card 0 is active", () => {
    expect(STACK_STEP).toBe(58);
    const c0 = stackCardTarget(0, 0, 5);
    const c4 = stackCardTarget(4, 0, 5);
    const c3 = stackCardTarget(3, 0, 5);
    // screen Y = naturalY + y; c3 at 0px, c4 at 22px, c0 at 44px
    expect(0 * 58 + c0.y).toBe(44);
    expect(4 * 58 + c4.y).toBe(22);
    expect(3 * 58 + c3.y).toBe(0);
    expect(c0.opacity).toBe(1);
    expect(c4.opacity).toBe(1);
    expect(c3.opacity).toBe(1);
  });
});

describe("snapTargetY", () => {
  it("keeps sheet on-screen when rotating from 844px portrait to 390px landscape", () => {
    const landscape = sheetDetents(390);
    const y = snapTargetY("half", landscape);
    expect(y).toBe(landscape.halfY);
    expect(y).toBeLessThan(landscape.closeY);
  });
});
