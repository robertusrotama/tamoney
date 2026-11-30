"use client";

import { animate, motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { useContext, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import { DialogFooter } from "./Dialog";
import { FormError } from "./Field";
import { Icon } from "./Icon";

const PAD = 6;
const KNOB = 52;

/** Where the save control sits on screen (the slider's end, or the Simpan button): the result screen's blue grows from it. */
export function saveOrigin(form: HTMLFormElement) {
  // the form's own control, or the Simpan button outside it (the Catat card)
  const el = [...form.querySelectorAll<HTMLElement>("[data-save]"), ...document.querySelectorAll<HTMLElement>("[data-save]")].find((e) => e.offsetWidth);
  if (!el) return undefined;
  const r = el.getBoundingClientRect();
  return { x: el.dataset.save === "slide" ? r.right - PAD - KNOB / 2 : r.left + r.width / 2, y: r.top + r.height / 2 };
}

/**
 * Slide-to-save: drag the knob to the end to submit the surrounding form. A short drag springs back.
 * Keyboard: Enter/Space on the knob submits. `blocked` (e.g. no amount yet) runs instead of submitting.
 * From md up (desktop) it is a plain submit button labelled `buttonLabel` instead.
 * In a full-screen phone dialog it is pinned to the dialog's bottom strip (with the form's `error` above it), so it never
 * needs a scroll; `hidden` takes it away meanwhile (Catat's keypad uses that strip too).
 */
export function SlideToSave({
  label,
  buttonLabel,
  pending,
  blocked,
  onBlocked,
  error,
  hidden,
  covered,
  noSpinner,
}: {
  label: string;
  buttonLabel: string;
  pending: boolean;
  blocked?: boolean;
  onBlocked?: () => void;
  error?: string;
  hidden?: boolean;
  /** Keeps the portaled footer mounted (inert) while an overlay covers the sheet, preventing a layout jump. */
  covered?: boolean;
  /** Suppresses the spinner inside the knob when an external animation (receipt printing) replaces it. */
  noSpinner?: boolean;
}) {
  const footer = useContext(DialogFooter);
  const anchor = useRef<HTMLSpanElement>(null); // sits inside the form: the pinned slider is portaled out of it
  const track = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLButtonElement>(null);
  const sliding = useRef(false);
  const x = useMotionValue(0);
  const max = () => (track.current?.offsetWidth ?? 300) - KNOB - PAD * 2;
  const fillW = useTransform(x, (v) => v + KNOB + PAD * 2);
  const hint = useTransform(x, (v) => 1 - Math.min(1, v / (max() * 0.6)));

  // A failed save (pending → false while still here) brings the knob home.
  useEffect(() => {
    if (!pending) {
      sliding.current = false;
      animate(x, 0, { type: "spring", bounce: 0.3, duration: 0.5 });
    }
  }, [pending, x]);

  const submit = () => {
    if (blocked) {
      sliding.current = false;
      animate(x, 0, { type: "spring", bounce: 0.4, duration: 0.5 });
      return onBlocked?.();
    }
    anchor.current?.closest("form")?.requestSubmit();
  };

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const end = max();
    if (x.get() + info.velocity.x * 0.1 > end * 0.8) {
      if (blocked) return submit();
      if (sliding.current) return;
      sliding.current = true;
      // Let the knob smoothly finish gliding to the end before triggering submit/transition.
      if (end - x.get() <= 2) {
        x.set(end);
        requestAnimationFrame(() => sliding.current && submit());
      } else {
        void animate(x, end, { duration: 0.18, ease: [0.22, 1, 0.36, 1] }).then(() => {
          if (sliding.current) submit();
        });
      }
    } else animate(x, 0, { type: "spring", bounce: 0.3, duration: 0.5 });
  };

  const control = (
    <>
      {/* Wrapper hides it on phones: Button's own inline-flex would beat a `hidden` on the button itself. */}
      <div data-save="button" className="hidden md:block">
        <Button
          type="submit"
          size="lg"
          disabled={pending}
          onClick={(e) => {
            if (!blocked) return;
            e.preventDefault();
            onBlocked?.();
          }}
          className="w-full"
        >
          {buttonLabel}
        </Button>
      </div>
      <div ref={track} data-save="slide" className="relative h-16 w-full overflow-hidden rounded-full bg-surface-dim md:hidden" style={{ padding: PAD }}>
        <motion.span aria-hidden style={{ width: fillW }} className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-primary/15" />
        <motion.span style={{ opacity: hint }} className="pointer-events-none absolute inset-0 flex items-center justify-center pl-12 text-[17px] font-medium text-on-surface-variant">
          {label}
        </motion.span>
        <motion.button
          ref={knob}
          type="button"
          aria-label={label}
          disabled={pending}
          drag="x"
          dragConstraints={track}
          dragElastic={0.05}
          dragMomentum={false}
          onDragEnd={onDragEnd}
          onKeyDown={(e) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            submit();
          }}
          style={{ x, width: KNOB }}
          whileTap={{ scale: 0.96 }}
          className="relative flex h-full touch-none items-center justify-center rounded-full bg-primary text-on-primary shadow-cta focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          {pending && !noSpinner ? (
            // CSS spin runs on the compositor, so it keeps turning while the page re-renders after the save
            <span className="flex animate-spin [animation-duration:0.9s]">
              <Icon name="progress_activity" className="text-[24px]" />
            </span>
          ) : (
            <Icon name="arrow_forward" className="text-[26px]" />
          )}
        </motion.button>
      </div>
    </>
  );

  return (
    <>
      <span ref={anchor} hidden />
      {footer === undefined ? (
        <>
          <FormError message={error} />
          <div className="pt-4">{control}</div>
        </>
      ) : (
        footer &&
        !hidden &&
        createPortal(
          <motion.div
            inert={covered}
            aria-hidden={covered}
            initial={false}
            animate={{ opacity: covered ? 0 : 1 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="border-t border-outline bg-card px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
          >
            <FormError message={error} />
            {control}
          </motion.div>,
          footer,
        )
      )}
    </>
  );
}
