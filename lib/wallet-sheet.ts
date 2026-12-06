export type SheetDetents = { fullY: number; halfY: number; closeY: number };
export type SheetSnap = "full" | "half" | "close";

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
