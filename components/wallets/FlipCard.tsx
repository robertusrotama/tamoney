"use client";

import { animate, motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { useT } from "@/components/I18n";
import { CARD_H } from "./WalletFace";

const TILT = 12; // max tilt in degrees
const EASE = { stiffness: 220, damping: 24, mass: 0.6 };
const FILM = "linear-gradient(115deg, #ffd9ec, #ffe6cf 12%, #fff6c9 22%, #d4f7e4 34%, #c9ecff 46%, #d9d4ff 58%, #f6d0ff 70%, #ffd9ec 82%, #ffe6cf)";
const FLIP = { type: "spring", bounce: 0.15, duration: 0.8 } as const;

const buzz = (ms: number) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
};

/** Light on a face: a glare that follows the pointer and a faint thin-film shimmer that shifts as the card turns. */
function Sheen({ mx, my, glow, lit }: { mx: MotionValue<number>; my: MotionValue<number>; glow: MotionValue<number>; lit: MotionValue<number> }) {
  const glare = useMotionTemplate`radial-gradient(45% 70% at ${mx}% ${my}%, rgb(255 255 255 / 0.35), transparent 65%)`;
  const filmPos = useMotionTemplate`${useTransform(mx, (v) => v * 1.6)}% ${useTransform(my, (v) => v * 1.2)}%`;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[16px]">
      <motion.div className="absolute inset-0 mix-blend-soft-light" style={{ backgroundImage: FILM, backgroundSize: "300% 300%", backgroundPosition: filmPos, opacity: useTransform(() => glow.get() * lit.get()) }} />
      <motion.div className="absolute inset-0 mix-blend-screen" style={{ backgroundImage: glare, opacity: lit }} />
    </div>
  );
}

/**
 * The open wallet card: it tilts toward the pointer (or with the phone), drag sideways to spin it, tap or Enter to turn it over.
 * `flipped` is the parent's (turning over decrypts the details); a spin that lands on the other face asks for the turn with `onToggle`.
 * Without `back` the card only tilts. `onFront` fires once the card has settled face up.
 */
export function FlipCard({
  front,
  back,
  flipped = false,
  onToggle,
  onFront,
  name,
}: {
  front: ReactNode;
  back?: ReactNode;
  flipped?: boolean;
  onToggle?: () => void;
  onFront?: () => void;
  name: string;
}) {
  const t = useT();
  const reduce = useReducedMotion();
  const turns = !!back && !!onToggle;

  const tx = useSpring(0, EASE); // rotateX from the pointer's height
  const ty = useSpring(0, EASE); // rotateY from the pointer's side
  const spin = useMotionValue(flipped ? 180 : 0); // the turn: multiples of 180, free while dragged
  const lit = useSpring(0, { stiffness: 160, damping: 26 }); // 1 while the pointer is on the card: no light when it is not
  const mx = useSpring(50, EASE); // light position, %
  const my = useSpring(35, EASE);
  const rotateY = useTransform(() => spin.get() + ty.get());
  // edge-on mid-spin the light sweeps across and the shimmer peaks
  const sweep = useTransform(rotateY, (r) => Math.sin((r * Math.PI) / 180));
  const lx = useTransform(() => mx.get() + sweep.get() * 40);
  const glow = useTransform(() => Math.min(0.9, 0.25 + (Math.abs(tx.get()) + Math.abs(ty.get())) / 30 + Math.abs(sweep.get()) * 0.5));
  const shadowX = useTransform(ty, (v) => -v * 1.4);
  const shadowScale = useTransform(sweep, (s) => 1 - Math.abs(s) * 0.45);

  const drag = useRef({ on: false, x: 0, t: 0, v: 0, moved: 0 });
  const face = (deg: number) => Math.round(deg / 180) % 2 !== 0;

  // Settle on the face the parent says, from wherever the spin is now (keeps a drag's momentum).
  useEffect(() => {
    const now = spin.get();
    let target = Math.round(now / 180) * 180;
    if (face(target) !== flipped) target += now >= target ? 180 : -180;
    const v = drag.current.v * 1000; // deg/ms → deg/s
    drag.current.v = 0;
    const a = animate(spin, target, reduce ? { duration: 0 } : { ...FLIP, velocity: v });
    a.then(() => !flipped && onFront?.());
    return () => a.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipped, reduce]);

  // Phone tilt where the browser gives it without asking (Android); iOS asks first, so it stays still there.
  useEffect(() => {
    if (reduce || !window.matchMedia("(hover: none)").matches) return;
    const DOE = globalThis.DeviceOrientationEvent as unknown as { requestPermission?: unknown } | undefined;
    if (!DOE || typeof DOE.requestPermission === "function") return;
    const on = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return;
      lit.set(1); // the phone's own tilt is the "hover"
      tx.set(Math.max(-TILT, Math.min(TILT, -(e.beta - 45) * 0.5)));
      ty.set(Math.max(-TILT, Math.min(TILT, e.gamma * 0.6)));
      mx.set(50 + (e.gamma / 90) * 100);
      my.set(50 + ((e.beta - 45) / 90) * 100);
    };
    window.addEventListener("deviceorientation", on);
    return () => window.removeEventListener("deviceorientation", on);
  }, [reduce, tx, ty, mx, my, lit]);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") lit.set(1);
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    mx.set(px * 100);
    my.set(py * 100);
    const d = drag.current;
    if (d.on) {
      const now = performance.now();
      const dx = e.clientX - d.x;
      spin.set(spin.get() + dx * 0.6);
      d.v = (dx * 0.6) / Math.max(1, now - d.t); // deg per ms
      d.x = e.clientX;
      d.t = now;
      d.moved += Math.abs(dx);
    } else if (e.pointerType === "mouse" && !reduce) {
      ty.set((px - 0.5) * 2 * TILT);
      tx.set(-(py - 0.5) * 2 * TILT);
    }
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!turns || reduce) return;
    drag.current = { on: true, x: e.clientX, t: performance.now(), v: 0, moved: 0 };
    spin.stop();
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onUp = () => {
    const d = drag.current;
    if (!d.on) return;
    d.on = false;
    if (d.moved < 4) {
      d.v = 0;
      return; // a tap: the click turns it
    }
    // where the momentum would carry it, rounded to a face
    const lands = face(Math.round((spin.get() + d.v * 140) / 180) * 180);
    buzz(8);
    if (lands !== flipped) onToggle?.();
    else {
      const target = Math.round((spin.get() + d.v * 140) / 180) * 180;
      animate(spin, target, { ...FLIP, velocity: d.v * 1000 });
      d.v = 0;
    }
  };
  const onLeave = () => {
    lit.set(0);
    if (drag.current.on) return;
    tx.set(0);
    ty.set(0);
    mx.set(50);
    my.set(35);
  };
  const toggle = () => {
    if (drag.current.moved >= 4) return; // the click that ends a spin
    buzz(10);
    onToggle?.();
  };

  const faceCls = "absolute inset-0 [backface-visibility:hidden] [-webkit-backface-visibility:hidden]";
  return (
    <div style={{ perspective: 1100, height: CARD_H }} className="relative select-none">
      <motion.div
        aria-hidden
        style={{ x: shadowX, scaleX: shadowScale }}
        className="pointer-events-none absolute inset-x-[10%] -bottom-3 h-8 rounded-[50%] bg-black/30 blur-[20px]"
      />
      <motion.div
        role={turns ? "button" : "group"}
        tabIndex={turns ? 0 : undefined}
        aria-pressed={turns ? flipped : undefined}
        aria-label={turns ? t(flipped ? "Balik kartu {name} ke depan" : "Balik kartu {name} untuk lihat sisi belakang", { name }) : name}
        onClick={turns ? toggle : undefined}
        onKeyDown={(e) => {
          if (!turns || e.target !== e.currentTarget) return; // keys inside the card's own buttons stay theirs
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggle?.();
          }
        }}
        onPointerMove={onMove}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={onLeave}
        style={{ rotateX: tx, rotateY, transformStyle: "preserve-3d", touchAction: turns ? "pan-y" : "auto" }}
        className={`relative h-full rounded-[16px] outline-none focus-visible:ring-2 focus-visible:ring-primary ${turns ? "cursor-grab active:cursor-grabbing" : ""}`}
      >
        <div className={faceCls} aria-hidden={flipped} inert={flipped}>
          {front}
          <Sheen mx={lx} my={my} glow={glow} lit={lit} />
        </div>
        {back && (
          <div className={faceCls} aria-hidden={!flipped} inert={!flipped} style={{ transform: "rotateY(180deg)" }}>
            {back}
            <Sheen mx={lx} my={my} glow={glow} lit={lit} />
          </div>
        )}
      </motion.div>
    </div>
  );
}
