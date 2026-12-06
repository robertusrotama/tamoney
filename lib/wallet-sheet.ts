export type SheetDetents = { fullY: number; halfY: number; closeY: number };
export type SheetSnap = "full" | "half" | "close";
export type StackSlot = { role: "active" | "peek" | "hidden"; slot: number; zIndex: number; visible: boolean; depth: number };

const FLICK_VELOCITY = 450; // px/s

/** Vertical Y positions (px from viewport top) for the mobile wallet history sheet's two detents and closed state. */
export function sheetDetents(viewportHeight: number): SheetDetents {
  const safeH = Math.max(240, Number.isFinite(viewportHeight) ? viewportHeight : 844);
  const fullY = Math.max(24, Math.min(64, Math.round(safeH * 0.065)));
  const halfY = Math.max(fullY + 96, Math.round(safeH * 0.52));
  const closeY = Math.max(halfY + 48, Math.round(safeH));
  return { fullY, halfY, closeY };
}

/** Chooses the target snap state from the sheet's current Y offset and vertical release velocity (px/s). */
export function resolveSheetSnap(currentY: number, velocityY: number, detents: SheetDetents): SheetSnap {
  const closeThreshold = detents.halfY + (detents.closeY - detents.halfY) * 0.35;
  if (currentY >= closeThreshold) return "close";
  if (velocityY <= -FLICK_VELOCITY) return "full";
  if (velocityY >= FLICK_VELOCITY) return currentY >= detents.halfY - 20 ? "close" : "half";
  return currentY <= (detents.fullY + detents.halfY) / 2 ? "full" : "half";
}

/** Computes a card's circular slot and z-order around `pickedIndex` so the stack wraps infinitely. */
export function circularStackSlot(index: number, pickedIndex: number, count: number, maxPeek = 2): StackSlot {
  const peekCount = Math.min(Math.max(0, count - 1), maxPeek);
  const behind = (pickedIndex - index + count) % count;
  if (behind === 0) return { role: "active", slot: peekCount, zIndex: count + 2, visible: true, depth: 0 };
  if (behind <= peekCount) return { role: "peek", slot: peekCount - behind, zIndex: count + 2 - behind, visible: true, depth: behind };
  return { role: "hidden", slot: peekCount, zIndex: Math.max(1, count - behind), visible: false, depth: behind };
}
