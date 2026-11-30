"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { isActive, isFramed, NAV_ITEMS } from "./active";
import { CatatButton } from "./QuickAdd";

const SPRING = { type: "spring", bounce: 0, duration: 0.4 } as const;

/**
 * Canvas + one centered column. Riwayat, Rencana and Dompet share one frame that lives here, in the layout, so it is never
 * remounted when you switch between them: the nav card and the profile card stay put in the left column and only the page's
 * own containers (placed in the grid below) change. The frame is exactly one screen tall on desktop: the page never
 * scrolls, the cards do. Every other page gets the nav on top, with Catat beside it on desktop, and scrolls as a page.
 * Phones get the bottom tab bar and scroll as a page everywhere.
 *
 * A framed page renders its containers as direct grid children (a fragment): `md:col-start-1 md:row-start-3` for the
 * card under the profile, `row-start-4` for the button below it, and `md:col-start-2 md:row-span-4 md:row-start-1` for the right column.
 */
export function AppShell({ nav, profile, children }: { nav: ReactNode; profile: ReactNode; children: ReactNode }) {
  const framed = isFramed(usePathname());
  return (
    <>
      <div className={`mx-auto w-full max-w-[1120px] px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-32 md:py-6 ${framed ? "md:h-dvh md:overflow-hidden" : ""}`}>
        {!framed && (
          <div className="mb-4 flex items-center gap-3">
            <div className="min-w-0 flex-1 md:max-w-[460px] md:flex-none md:basis-[460px]">{nav}</div>
            <div className="hidden w-48 md:block">
              <CatatButton className="h-12" />
            </div>
          </div>
        )}
        <div
          className={
            framed ? "grid grid-cols-[minmax(0,1fr)] gap-4 md:h-full md:grid-cols-[460px_minmax(0,1fr)] md:grid-rows-[auto_auto_minmax(0,1fr)_auto]" : ""
          }
        >
          {framed && <div className="hidden md:col-start-1 md:row-start-1 md:block">{nav}</div>}
          {framed && <div className="md:col-start-1 md:row-start-2">{profile}</div>}
          {children}
        </div>
      </div>
      <TabBar />
    </>
  );
}

/** Logo, the three menus (desktop; phones use the tab bar), and the bell on pages without a profile card. */
export function NavCard({ bell }: { bell: ReactNode }) {
  const path = usePathname();
  const t = useT();
  return (
    <nav aria-label={t("Navigasi utama")} className="flex items-center justify-between gap-2 rounded-[28px] bg-card py-2 pr-2 pl-4">
      <Link href="/" aria-label="TaMoney" className="flex shrink-0 rounded-[8px] focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none">
        <img src="/icons/logo.png" alt="" width={28} height={28} />
      </Link>
      {/* like the phone tab bar: the current menu is a blue pill with its label, the others are icon-only */}
      <div className="hidden items-center gap-1 md:flex">
        {NAV_ITEMS.map((i) => {
          const active = isActive(path, i.href);
          return (
            <motion.div key={i.href} layout transition={SPRING}>
              <Link
                href={i.href}
                prefetch
                aria-current={active ? "page" : undefined}
                aria-label={t(i.label)}
                className="relative flex h-9 items-center justify-center gap-2 rounded-full bg-inset px-3 text-[14px] font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
              >
                {active && <motion.span layoutId="nav-pill" transition={SPRING} className="absolute inset-0 rounded-full bg-primary" />}
                <span className={`relative flex items-center gap-2 ${active ? "pr-1 text-on-primary" : "text-on-surface"}`}>
                  <Icon name={i.icon} filled={active} className="text-[20px]" />
                  {active && <span>{t(i.label)}</span>}
                </span>
              </Link>
            </motion.div>
          );
        })}
      </div>
      {/* framed pages keep the bell in their profile card */}
      <div className="flex items-center gap-1">{!isFramed(path) && bell}</div>
    </nav>
  );
}

/** Scrolling down shrinks the tab bar to a small row of icons in the middle; scrolling up, the top of the page, or a tap on it brings it back. */
function useCompactOnScroll(path: string) {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y < 48 || y < last - 6) setCompact(false);
      else if (y > last + 6) setCompact(true);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // a new page starts at the top
  const [seen, setSeen] = useState(path);
  if (seen !== path) {
    setSeen(path);
    setCompact(false);
  }
  return [compact, setCompact] as const;
}

/**
 * Phone tab bar: the current menu is a blue pill with its label, the others are icon-only. While scrolling down it
 * shrinks to three small icons centered on screen; tapping it in that state only restores it (no navigation).
 */
function TabBar() {
  const path = usePathname();
  const t = useT();
  const [compact, setCompact] = useCompactOnScroll(path);
  return (
    // the wrapper keeps clear of the + button while open; the bar centers itself when compact
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] [@media(display-mode:standalone)]:bottom-[max(0.5rem,calc(env(safe-area-inset-bottom)-1rem))] z-40 flex justify-center pl-4 md:hidden ${
        compact ? "pr-4" : "pr-[calc(1rem+60px+0.75rem)]"
      }`}
    >
      <motion.nav
        layout
        transition={SPRING}
        aria-label={t("Navigasi utama")}
        onClickCapture={(e) => {
          if (!compact) return;
          e.preventDefault();
          e.stopPropagation();
          setCompact(false);
        }}
        style={{ borderRadius: 9999 }}
        className={`pointer-events-auto flex items-center bg-card shadow-pop ${compact ? "mb-2 h-11 gap-1 p-1.5" : "h-[60px] w-full gap-2 p-2"}`}
      >
        {NAV_ITEMS.map((i) => {
          const active = isActive(path, i.href);
          return (
            <motion.div key={i.href} layout transition={SPRING} className={compact ? "flex-none" : active ? "min-w-0 flex-[2.2]" : "flex-1"}>
              <Link
                href={i.href}
                prefetch
                aria-current={active ? "page" : undefined}
                aria-label={t(i.label)}
                className={`relative flex items-center justify-center gap-2 rounded-full bg-inset font-semibold ${
                  compact ? "size-8 text-[13px]" : "h-11 text-[15px]"
                }`}
              >
                {active && <motion.span layoutId="tab-pill" transition={SPRING} className="absolute inset-0 rounded-full bg-primary" />}
                <span className={`relative flex items-center gap-2 ${active ? "text-on-primary" : "text-on-surface"}`}>
                  <Icon name={i.icon} filled={active} className={compact ? "text-[18px]" : "text-[22px]"} />
                  {active && !compact && <span className="truncate">{t(i.label)}</span>}
                </span>
              </Link>
            </motion.div>
          );
        })}
      </motion.nav>
    </div>
  );
}
