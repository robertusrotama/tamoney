"use client";

import { animate } from "motion/react";
import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";

const subscribe = () => () => {};

// Opacity on an ancestor turns backdrop blur off (Safari) until it ends: glass blocks only rise, they don't fade.
const GLASS = '.glass, [class*="backdrop-blur"]';

/**
 * Remounts on every menu switch (Next.js template): the new page's top-level blocks — title, cards, sections —
 * fade and rise in one after another. Runs before paint so nothing flashes; Reduce Motion keeps only the fade.
 * Not on a first load: the page is still hydrating then, and touching its styles here breaks hydration.
 */
export default function Template({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Hydration renders with the server snapshot (true); a client navigation mounts with the client one (false).
  const hydrating = useRef(
    useSyncExternalStore(
      subscribe,
      () => false,
      () => true,
    ),
  ).current;

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || hydrating) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let runs: ReturnType<typeof animate>[] = [];
    const reveal = () => {
      const page = root.firstElementChild;
      const blocks = page ? ([...page.children].slice(0, 12) as HTMLElement[]) : [];
      runs.forEach((r) => r.stop());
      runs = blocks.map((el, i) => {
        const glass = el.matches(GLASS) || !!el.querySelector(GLASS);
        const fade = glass ? {} : { opacity: [0, 1] };
        const move = still ? {} : { y: [14, 0], scale: [0.985, 1] };
        return animate(el, { ...fade, ...move }, { type: "spring", bounce: 0, duration: 0.45, delay: i * 0.05 });
      });
    };
    reveal();
    // The skeleton (loading.tsx) is swapped for the real page in place: reveal the real cards too.
    const mo = new MutationObserver(reveal);
    mo.observe(root, { childList: true });
    return () => {
      mo.disconnect();
      runs.forEach((r) => r.stop());
    };
  }, [hydrating]);

  return <div ref={ref}>{children}</div>;
}
