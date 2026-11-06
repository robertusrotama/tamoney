"use client";

import { animate } from "motion/react";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { isFramed } from "@/components/shell/active";

const subscribe = () => () => {};

// Opacity on an ancestor turns backdrop blur off (Safari) until it ends: glass blocks only rise, they don't fade.
const GLASS = '.glass, [class*="backdrop-blur"]';

/** The blocks to animate: children that draw a box (a `display: contents` wrapper contributes its own children, hidden ones nothing). */
const boxes = (els: Element[]): HTMLElement[] =>
  els.flatMap((el) => {
    const d = getComputedStyle(el).display;
    return d === "contents" ? boxes([...el.children]) : d === "none" ? [] : [el as HTMLElement];
  });

/**
 * Remounts on every menu switch (Next.js template). The nav and profile cards live in the layout and are never touched:
 * only this page's own containers fade and slide in, one after another, straight up from below.
 * Runs before paint so nothing flashes; Reduce Motion keeps only the fade. Not on a first load: the page is still
 * hydrating then, and touching its styles here breaks hydration.
 */
export default function Template({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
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
    const reveal = (soft: boolean) => {
      // framed pages put their containers straight in the layout's grid; the others wrap them in one page block
      const page = isFramed(path) ? root : root.firstElementChild;
      const blocks = page ? boxes([...page.children]).slice(0, 14) : [];
      runs.forEach((r) => r.stop());
      runs = blocks.map((el, i) => {
        const glass = el.matches(GLASS) || !!el.querySelector(GLASS);
        const fade = glass ? {} : { opacity: [soft ? 0.4 : 0, 1] };
        const move = still || soft ? {} : { y: [24, 0] };
        return animate(el, { ...fade, ...move }, { type: "spring", bounce: 0, duration: soft ? 0.3 : 0.5, delay: soft ? 0 : i * 0.05 });
      });
    };
    reveal(false);
    // The skeleton (loading.tsx) is swapped for the real page in place: the real containers only fade in over it.
    const mo = new MutationObserver(() => reveal(true));
    mo.observe(root, { childList: true });
    return () => {
      mo.disconnect();
      runs.forEach((r) => r.stop());
    };
  }, [hydrating, path]);

  return (
    <div ref={ref} className="contents">
      {children}
    </div>
  );
}
