"use client";

import { motion, useDragControls } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

const HOLD = 350; // ms the finger rests on a card before it lifts
const SLOP = 8; // px it may drift meanwhile; further is a scroll, not a hold

/**
 * One card of a sortable stack: press and hold, and it lifts; then slide it up or down to its new place.
 * A tap (or a scroll that starts on the card) behaves as before. The drag starts from the hold, not from the first
 * touch, so on a phone the page still scrolls under a finger that moves right away.
 * `step` is how far apart the cards sit (the strip of each card that shows); the card moves one place per `step` dragged.
 * Siblings glide aside by themselves (layout animation) once the parent re-orders its list in `onMove`.
 */
export function SortableCard({
  id,
  index,
  count,
  step,
  axis = "y",
  disabled = false,
  style,
  onMove,
  onDrop,
  children,
}: {
  id: string;
  index: number;
  count: number;
  step: number;
  /** "x" for a horizontal strip (phone). */
  axis?: "x" | "y";
  disabled?: boolean;
  style?: CSSProperties;
  onMove: (id: string, to: number) => void;
  onDrop: () => void;
  children: ReactNode;
}) {
  const controls = useDragControls();
  const el = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const start = useRef({ x: 0, y: 0 });
  const from = useRef(0); // where the card was when it was lifted
  const held = useRef(false); // lifted: the finger moves the card, not the page
  const swallow = useRef(false); // the click that ends a hold or a drag must not open the card
  const [lifted, setLifted] = useState(false);

  // Non-passive: once a card is held, preventDefault stops the page from scrolling under it (touch).
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const block = (e: TouchEvent) => held.current && e.cancelable && e.preventDefault();
    node.addEventListener("touchmove", block, { passive: false });
    return () => node.removeEventListener("touchmove", block);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const release = () => {
    window.clearTimeout(timer.current);
    held.current = false;
    setLifted(false);
  };

  return (
    <motion.div
      ref={el}
      layout="position"
      drag={axis}
      dragListener={false}
      dragControls={controls}
      dragElastic={0}
      dragMomentum={false}
      dragSnapToOrigin
      whileDrag={{ scale: 1.03 }}
      transition={{ type: "spring", bounce: 0, duration: 0.3 }}
      style={{ ...style, ...(lifted && { zIndex: 100 }) }}
      onDrag={(_, info) => {
        const to = Math.max(0, Math.min(count - 1, Math.round(from.current + (axis === "x" ? info.offset.x : info.offset.y) / step)));
        if (to !== index) onMove(id, to);
      }}
      onDragEnd={() => {
        release();
        onDrop();
      }}
      onPointerDown={(e) => {
        if (disabled) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        swallow.current = false;
        start.current = { x: e.clientX, y: e.clientY };
        const down = e.nativeEvent;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
          held.current = true;
          swallow.current = true;
          from.current = index;
          setLifted(true);
          navigator.vibrate?.(12);
          controls.start(down);
        }, HOLD);
      }}
      onPointerMove={(e) => {
        if (!held.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > SLOP) window.clearTimeout(timer.current);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onClickCapture={(e) => {
        if (!swallow.current) return;
        swallow.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
      onContextMenu={(e) => e.preventDefault()} // a long press must not open the phone's menu
      className={`relative select-none [-webkit-touch-callout:none] ${disabled ? "pointer-events-none" : "touch-manipulation"}`}
    >
      {children}
    </motion.div>
  );
}
