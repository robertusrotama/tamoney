export const STACK_STEP = 58; // px of each card's top strip exposed above the next card
export const PEEK_STEP = 22; // px of each back card peeking behind the active card
export const MAX_PEEK = 2; // how many cards behind the active card stay visible
const CARD_HEIGHT = 207;

export type SheetDetents = { fullY: number; halfY: number; closeY: number };
export type SheetSnap = "full" | "half" | "close";
export type StackSlot = { role: "active" | "peek" | "hidden"; slot: number; zIndex: number; visible: boolean; depth: number };

const FLICK_VELOCITY = 450; // px/s

/** Vertical Y positions (px from viewport top) for the mobile wallet history sheet's two detents and closed state. */
export function sheetDetents(viewportHeight: number, minHalfY?: number): SheetDetents {
  const safeH = Math.max(240, Number.isFinite(viewportHeight) ? viewportHeight : 844);
  const fullY = Math.max(24, Math.min(64, Math.round(safeH * 0.065)));
  const rawClose = Math.max(fullY + 144, Math.round(safeH));
  const baseHalf = Math.max(fullY + 96, Math.round(safeH * 0.52));
  const wantedHalf = minHalfY !== undefined && Number.isFinite(minHalfY) ? Math.max(baseHalf, Math.round(minHalfY)) : baseHalf;
  const maxHalf = Math.max(fullY + 96, rawClose - 160);
  const halfY = Math.min(wantedHalf, maxHalf);
  const closeY = Math.max(halfY + 48, rawClose);
  return { fullY, halfY, closeY };
}

/** Resolves the Y coordinate for a given open detent state (`"full"` or `"half"`). */
export function snapTargetY(snap: "full" | "half", detents: SheetDetents): number {
  return snap === "full" ? detents.fullY : detents.halfY;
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
export function circularStackSlot(index: number, pickedIndex: number, count: number, maxPeek = MAX_PEEK): StackSlot {
  const peekCount = Math.min(Math.max(0, count - 1), maxPeek);
  const behind = (pickedIndex - index + count) % count;
  if (behind === 0) return { role: "active", slot: peekCount, zIndex: count + 2, visible: true, depth: 0 };
  if (behind <= peekCount) return { role: "peek", slot: peekCount - behind, zIndex: count + 2 - behind, visible: true, depth: behind };
  return { role: "hidden", slot: peekCount, zIndex: Math.max(1, count - behind), visible: false, depth: behind };
}

/** Computes the GSAP relative `y`, `opacity`, and `scale` for card `index` when `pickedIndex` is active. */
export function stackCardTarget(index: number, pickedIndex: number, count: number) {
  const naturalY = index * STACK_STEP;
  const peekCount = Math.min(Math.max(0, count - 1), MAX_PEEK);
  const activeY = peekCount * PEEK_STEP;
  const hiddenY = activeY + CARD_HEIGHT + 160;
  const info = circularStackSlot(index, pickedIndex, count, MAX_PEEK);
  if (info.role === "active") return { y: activeY - naturalY, opacity: 1, scale: 1 };
  if (info.role === "peek") return { y: info.slot * PEEK_STEP - naturalY, opacity: 1, scale: Math.max(0.92, 1 - info.depth * 0.025) };
  return { y: hiddenY - naturalY, opacity: 0, scale: 0.96 };
}
