"use client";

import { useEffect, useRef } from "react";

/** Digits scramble into place, left to right, whenever the text changes (the number arriving after the card turns over). */
export function Scramble({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const first = useRef(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (first.current || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      first.current = false;
      el.textContent = text;
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 560);
      el.textContent = k < 1 ? [...text].map((c, i) => (/\d/.test(c) && k <= (i + 1) / text.length ? String((Math.random() * 10) | 0) : c)).join("") : text;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [text]);
  return <p ref={ref}>{text}</p>;
}
