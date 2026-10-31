"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { compactRupiah, sumExpr } from "@/lib/money";
import { useLang, useT } from "@/components/I18n";
import { withDots } from "@/components/ui/AmountInput";
import { Icon } from "@/components/ui/Icon";
import { useMedia } from "@/components/ui/useMedia";

export type PadKey = string; // "0"–"9", "+", "-", "⌫"

/** Applies one key to the raw keypad text ("20000+5000"): no leading zeros, one operator at a time, 12 digits per number. */
export function press(expr: string, key: PadKey): string {
  if (key === "⌫") return expr.slice(0, -1);
  const last = expr.at(-1) ?? "";
  if (key === "+" || key === "-")
    return !expr
      ? expr
      : /[+-]/.test(last)
        ? expr.slice(0, -1) + key
        : expr + key;
  const current = expr.split(/[+-]/).at(-1) ?? "";
  if (current === "0") return expr.slice(0, -1) + key;
  return current.length >= 12 ? expr : expr + key;
}

/** Keypad state shared by Catat's forms: the raw text, its sum, and whether the pad is up (a new, empty form starts on it). */
export function useAmountPad(start: number | undefined, isNew: boolean) {
  const [expr, setExpr] = useState(start ? String(start) : "");
  const [pad, setPad] = useState(isNew && !start);
  const key = useCallback((k: PadKey) => setExpr((e) => press(e, k)), []);
  // Desktop has a real keyboard: no on-screen pad, AmountDisplay takes the typed keys instead.
  const desktop = useMedia("(min-width: 768px)");
  const closePad = useCallback(() => {
    setPad(false);
    setExpr((e) => (/[+-]/.test(e) ? String(sumExpr(e) || "") : e)); // show the result once done
  }, []);
  return {
    expr,
    setExpr,
    total: sumExpr(expr),
    pad: pad && !desktop,
    typing: desktop,
    openPad: () => setPad(true),
    closePad,
    key,
  };
}

/** "Rp 20.000+5.000" in huge type; tapping it opens the keypad, ⌫ removes the last key. */
export function AmountDisplay({
  expr,
  onOpen,
  onKey,
  tone,
  typing,
}: {
  expr: string;
  onOpen: () => void;
  onKey: (k: PadKey) => void;
  tone?: string;
  /** Desktop: a blinking caret says "just type". */
  typing?: boolean;
}) {
  const t = useT();
  const root = useRef<HTMLDivElement>(null);
  useTypedKeys(!!typing, onKey, undefined, root);
  const shown = expr.replace(/\d+/g, (n) => withDots(n)) || "0";
  const size =
    shown.length > 14
      ? "text-[34px]"
      : shown.length > 9
        ? "text-[44px]"
        : "text-[60px]";
  // Too wide for the row even at the smallest size: show "1,2 M" instead of a cut-off "1.200.000.0…",
  // and the exact figure small underneath. Measured against a hidden copy at full length.
  const lang = useLang();
  const box = useRef<HTMLSpanElement>(null);
  const full = useRef<HTMLSpanElement>(null);
  const [tight, setTight] = useState(false);
  useLayoutEffect(() => {
    const measure = () =>
      box.current &&
      full.current &&
      setTight(full.current.offsetWidth > box.current.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [shown, size]);
  const parts = expr.match(/\d+/g) ?? [];
  const short = expr.replace(
    /\d+/g,
    (n) => compactRupiah(Number(n), lang).text,
  );
  let digit = 0;
  return (
    <div ref={root}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpen}
          aria-label={t("Ubah nominal: Rp {x}", { x: shown })}
          className="flex min-w-0 flex-1 items-baseline gap-3 text-left focus-visible:outline-none"
        >
          <span className="text-[22px] font-medium text-on-surface-variant">
            Rp
          </span>
          <span
            ref={box}
            className={`relative min-w-0 flex-1 truncate leading-none font-bold tracking-[-0.03em] tabular-nums ${size} ${expr ? (tone ?? "text-on-surface") : "text-on-surface-variant/50"}`}
          >
            <span
              ref={full}
              aria-hidden
              className="invisible absolute top-0 left-0 whitespace-nowrap"
            >
              {shown}
            </span>
            {tight ? (
              <motion.span
                key="short"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="inline-block origin-left"
              >
                {short.replace(/[+-]/g, (op) => ` ${op === "-" ? "−" : "+"} `)}
              </motion.span>
            ) : (
              <>
                {/* popLayout: a deleted digit lifts and fades out of the flow, so the rest close the gap at once */}
                <AnimatePresence initial={false} mode="popLayout">
                  {[...shown].map((ch, i) =>
                    /\d/.test(ch) ? (
                      <motion.span
                        key={`d${digit++}-${ch}`}
                        layout="position"
                        className="inline-block"
                        initial={{ opacity: 0, y: "35%", scale: 0.8 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{
                          opacity: 0,
                          y: "-30%",
                          scale: 0.6,
                          filter: "blur(4px)",
                          transition: { duration: 0.18, ease: "easeIn" },
                        }}
                        transition={{
                          type: "spring",
                          bounce: 0.35,
                          duration: 0.35,
                        }}
                      >
                        {ch}
                      </motion.span>
                    ) : (
                      <motion.span
                        key={`s${i}-${ch}`}
                        layout="position"
                        exit={{ opacity: 0, transition: { duration: 0.12 } }}
                        className={`inline-block ${ch === "." ? "" : "mx-1 text-on-surface-variant"}`}
                      >
                        {ch}
                      </motion.span>
                    ),
                  )}
                </AnimatePresence>
              </>
            )}
            {typing && (
              <motion.span
                aria-hidden
                className="ml-1 inline-block h-[0.8em] w-[3px] translate-y-[0.08em] rounded-full bg-primary"
                animate={{ opacity: [1, 1, 0, 0] }}
                transition={{
                  duration: 1.1,
                  repeat: Infinity,
                  times: [0, 0.5, 0.55, 1],
                }}
              />
            )}
          </span>
        </button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={() => onKey("⌫")}
          disabled={!expr}
          aria-label={t("Hapus angka")}
          className="flex size-12 shrink-0 items-center justify-center rounded-full text-on-surface disabled:opacity-30"
        >
          <Icon name="backspace" className="text-[28px]" />
        </motion.button>
      </div>
      <AnimatePresence initial={false}>
        {tight && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="truncate pt-1 pl-[46px] text-[15px] text-on-surface-variant tabular-nums"
          >
            {parts.length > 1
              ? `= Rp ${withDots(String(sumExpr(expr)))}`
              : `Rp ${shown}`}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "-", "0", "+"];

/**
 * Digits, + −, ⌫ typed outside a text field go to the amount; `onClose` (if any) takes Enter/Esc.
 * With `root`, only while focus is in root's dialog or form (or nowhere) and no other dialog is on top, so the
 * home page's inline form and the Catat dialog never both take the same keys.
 */
function useTypedKeys(
  on: boolean,
  onKey: (k: PadKey) => void,
  onClose?: () => void,
  root?: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!on) return;
    const onDown = (e: KeyboardEvent) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target as Element).closest?.("input, textarea, [contenteditable]")
      )
        return;
      if (root?.current) {
        const dialog = [...document.querySelectorAll("dialog[open]")].at(-1);
        if (dialog && !dialog.contains(root.current)) return; // another dialog is on top
        const scope = dialog ?? root.current.closest("form") ?? root.current; // in a dialog, its close button counts too
        const focus = document.activeElement;
        if (focus && focus !== document.body && !scope.contains(focus)) return;
      }
      if (/^[0-9+-]$/.test(e.key)) onKey(e.key);
      else if (e.key === "Backspace") onKey("⌫");
      else if (onClose && (e.key === "Enter" || e.key === "Escape")) onClose();
      else return;
      e.preventDefault();
      e.stopPropagation(); // Esc closes the keypad, not the whole dialog
    };
    window.addEventListener("keydown", onDown, true);
    return () => window.removeEventListener("keydown", onDown, true);
  }, [on, onKey, onClose, root]);
}

/** Round iOS-calculator keys (phones). A hardware keyboard works too while it's open (digits, + −, ⌫, Enter/Esc closes). */
export function Keypad({
  onKey,
  onClose,
}: {
  onKey: (k: PadKey) => void;
  onClose: () => void;
}) {
  const t = useT();
  useTypedKeys(true, onKey, onClose);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 16 }}
      className="space-y-6 pt-10"
    >
      <div className="mx-auto grid max-w-[320px] grid-cols-3 gap-x-6 gap-y-3">
        {KEYS.map((k) => (
          <motion.button
            key={k}
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => onKey(k)}
            aria-label={k === "-" ? t("Kurang") : k === "+" ? t("Tambah") : k}
            className="flex aspect-square items-center justify-center rounded-full bg-surface-dim text-[34px] font-light text-on-surface tabular-nums active:bg-on-surface/15"
          >
            {k === "-" ? "−" : k}
          </motion.button>
        ))}
      </div>
      <div className="flex justify-center">
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={onClose}
          className="flex h-14 items-center gap-2 rounded-full bg-primary px-8 text-[17px] font-semibold text-on-primary"
        >
          <Icon name="close" className="text-[22px]" /> {t("Tutup")}
        </motion.button>
      </div>
    </motion.div>
  );
}
