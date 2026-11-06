"use client";

import { motion, useAnimationFrame, useMotionValue, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { packPages } from "@/lib/pack-pages";

const GAP = 20; // between the sections of one page
const DOTS = 28; // room kept under the pages for the pagination, when there is more than one page
const PAGE_MS = 7000; // how long a page stays before the next one slides in

/**
 * `node` is plain content (the card makes it come up softly when its page first arrives) or a function that gets whether
 * the section has arrived, to play an animation of its own. Either way it plays once: going back to a page that was
 * already shown does not replay it (a refresh does).
 */
export type ForYouSection = { key: string; node: ReactNode | ((active: boolean) => ReactNode); alone?: boolean };

/** Children come up softly, one after another (`i`), when `active` turns true. */
export function Show({ active, i = 0, className = "", children }: { active: boolean; i?: number; className?: string; children: ReactNode }) {
  return (
    <motion.div
      initial={false}
      animate={active ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
      transition={{ type: "spring", bounce: 0, duration: 0.5, delay: active ? i * 0.08 : 0 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const render = (s: ForYouSection, active: boolean, order: number) =>
  typeof s.node === "function" ? (
    s.node(active)
  ) : (
    <Show active={active} i={order * 2}>
      {s.node}
    </Show>
  );

/**
 * The "For You" card: a title with previous / next buttons, pages that slide sideways, and a pagination whose
 * current page is a pill that fills while the timer runs (then the next page comes). The timer pauses while the
 * pointer or focus is on the card, and is off under Reduce Motion. After the last page it starts over from the first.
 *
 * The pages adapt to the room: every section is measured (in a hidden copy) and as many as fit go on a page, so a tall
 * desktop card may show several at once and a phone card fewer; a section marked `alone` always has its own page.
 * Fill the parent's height.
 */
export function ForYouCard({ sections, title }: { sections: ForYouSection[]; title: string }) {
  const t = useT();
  const reduce = useReducedMotion();
  const card = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ room: number; heights: number[] } | null>(null);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const [seen, setSeen] = useState<string[]>([]); // sections whose page has been shown: their animation has played
  const progress = useMotionValue(0);
  const keys = sections.map((s) => s.key).join();

  // The observer fires once on observe() and again whenever the room or a section's height changes.
  useEffect(() => {
    const b = box.current;
    const p = probe.current;
    if (!b || !p) return;
    const measure = () => setSize({ room: b.clientHeight, heights: [...p.children].map((c) => (c as HTMLElement).offsetHeight) });
    const ro = new ResizeObserver(measure);
    ro.observe(b);
    [...p.children].forEach((c) => ro.observe(c));
    return () => ro.disconnect();
  }, [keys]);

  const alone = sections.map((s) => !!s.alone);
  // Right after the sections change (a filter drops one) the measurement is still the old one: ignore it until re-measured.
  const fit = size && size.heights.length === sections.length ? size : null;
  let pages = fit ? packPages(fit.heights, fit.room, GAP, alone) : [sections.map((_, i) => i)];
  if (fit && pages.length > 1) pages = packPages(fit.heights, fit.room - DOTS, GAP, alone);
  const last = pages.length - 1;
  const shown = Math.min(page, last);

  // Whatever is on the page in view has arrived (adjusted during render, once the pages are measured).
  const arriving = size ? pages[shown].map((i) => sections[i].key).filter((k) => !seen.includes(k)) : [];
  if (arriving.length) setSeen([...seen, ...arriving]);

  // Past either end it wraps round (instantly: a long slide back across every page would only be noise).
  const go = (i: number) => {
    const v = view.current;
    if (!v) return;
    const to = (i + pages.length) % pages.length;
    progress.set(0);
    v.scrollTo({ left: to * v.clientWidth, behavior: reduce || i < 0 || i > last ? "auto" : "smooth" });
  };

  // The timer: it fills the current page's pill, and at the end slides to the next page.
  useAnimationFrame((_, delta) => {
    if (reduce || paused || last < 1) return;
    if (card.current?.closest("[inert]")) return; // the card is turned over (Catat is open)
    const next = progress.get() + Math.min(delta, 100) / PAGE_MS;
    if (next >= 1) go(shown + 1);
    else progress.set(next);
  });

  return (
    <div
      ref={card}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="flex h-full min-h-0 flex-col gap-4"
    >
      <div className="flex shrink-0 items-center justify-between gap-3">
        <h2 className="text-[26px] font-semibold tracking-[-0.02em] md:text-[28px]">{title}</h2>
        <div className="flex gap-2">
          {[
            { icon: "chevron_left", label: t("Sebelumnya"), to: shown - 1 },
            { icon: "chevron_right", label: t("Berikutnya"), to: shown + 1 },
          ].map((b) => (
            <motion.button
              key={b.icon}
              type="button"
              onClick={() => go(b.to)}
              aria-label={b.label}
              whileTap={{ scale: 0.92 }}
              className="flex size-10 items-center justify-center rounded-full bg-inset hover:bg-surface-dim focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <Icon name={b.icon} className="text-[22px]" />
            </motion.button>
          ))}
        </div>
      </div>

      <div ref={box} className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={view}
          onScroll={(e) => {
            const i = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth);
            if (i !== page) {
              setPage(i);
              progress.set(0);
            }
          }}
          className={`flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden [scrollbar-width:none] ${size ? "" : "opacity-0"}`}
        >
          {pages.map((idx, pi) => (
            <div
              key={pi}
              role="group"
              aria-label={t("Halaman {n}", { n: pi + 1 })}
              className="flex w-full shrink-0 snap-start flex-col gap-5 overflow-y-auto overscroll-x-contain"
            >
              {idx.map((i, order) => (
                <div key={sections[i].key}>{render(sections[i], seen.includes(sections[i].key), order)}</div>
              ))}
            </div>
          ))}
        </div>

        {pages.length > 1 && (
          <div className="flex h-6 shrink-0 items-end justify-center gap-1" style={{ marginTop: DOTS - 24 }}>
            {pages.map((_, i) => {
              const on = i === shown;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={t("Halaman {n}", { n: i + 1 })}
                  aria-current={on ? "true" : undefined}
                  className="flex h-5 items-center rounded-full px-0.5 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                >
                  <motion.span
                    initial={false}
                    animate={{ width: on ? 40 : 8 }}
                    transition={{ type: "spring", bounce: 0, duration: 0.4 }}
                    className="relative block h-2 overflow-hidden rounded-full bg-on-surface/15"
                  >
                    {on && <motion.span style={{ scaleX: reduce ? 1 : progress }} className="absolute inset-0 origin-left rounded-full bg-on-surface" />}
                  </motion.span>
                </button>
              );
            })}
          </div>
        )}

        {/* a hidden copy of every section, only to measure it at the page's width */}
        <div ref={probe} aria-hidden inert className="pointer-events-none invisible absolute inset-x-0 top-0 -z-10">
          {sections.map((s) => (
            <div key={s.key}>{render(s, true, 0)}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
