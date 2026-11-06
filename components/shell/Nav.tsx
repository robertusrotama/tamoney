"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { isActive, isFramed, NAV_ITEMS } from "./active";
import { CatatButton } from "./QuickAdd";

const SPRING = { type: "spring", bounce: 0, duration: 0.4 } as const;

const BellCtx = createContext<ReactNode>(null);

/** The notification bell, placed by the profile card on pages that have one. */
export function BellSlot() {
  return useContext(BellCtx);
}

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
export function AppShell({ nav, bell, profile, children }: { nav: ReactNode; bell: ReactNode; profile: ReactNode; children: ReactNode }) {
  const framed = isFramed(usePathname());
  return (
    <BellCtx.Provider value={bell}>
      <div className={`mx-auto w-full max-w-[1120px] px-4 pt-4 pb-32 md:py-6 ${framed ? "md:h-dvh md:overflow-hidden" : ""}`}>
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
    </BellCtx.Provider>
  );
}

/** Logo, the three menus (desktop; phones use the tab bar), and the bell + account menu passed in as `actions`. */
export function NavCard({ bell, actions }: { bell: ReactNode; actions: ReactNode }) {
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
      <div className="flex items-center gap-1">
        {/* framed pages keep the bell in their profile card */}
        {!isFramed(path) && bell}
        {actions}
      </div>
    </nav>
  );
}

/** Scrolling down folds the tab bar to just the current menu (like Instagram); scrolling up, or the top of the page, brings it back. */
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
  return compact;
}

/** Phone tab bar: the current menu is a blue pill with its label, the others are icon-only (and fold away while scrolling down). */
function TabBar() {
  const path = usePathname();
  const t = useT();
  const compact = useCompactOnScroll(path);
  return (
    <motion.nav
      layout
      transition={SPRING}
      aria-label={t("Navigasi utama")}
      className={`fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-4 z-40 flex h-[60px] items-center gap-2 rounded-full bg-card p-2 shadow-pop md:hidden ${
        compact ? "" : "right-[calc(1rem+60px+0.75rem)]"
      }`}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {NAV_ITEMS.map((i) => {
          const active = isActive(path, i.href);
          if (compact && !active) return null;
          return (
            <motion.div
              key={i.href}
              layout
              transition={SPRING}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className={compact ? "flex-none" : active ? "min-w-0 flex-[2.2]" : "flex-1"}
            >
              <Link
                href={i.href}
                prefetch
                aria-current={active ? "page" : undefined}
                aria-label={t(i.label)}
                className={`relative flex h-11 items-center justify-center gap-2 rounded-full bg-inset text-[15px] font-semibold ${compact ? "px-4" : ""}`}
              >
                {active && <motion.span layoutId="tab-pill" transition={SPRING} className="absolute inset-0 rounded-full bg-primary" />}
                <span className={`relative flex items-center gap-2 ${active ? "text-on-primary" : "text-on-surface"}`}>
                  <Icon name={i.icon} filled={active} className="text-[22px]" />
                  {active && <span className="truncate">{t(i.label)}</span>}
                </span>
              </Link>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </motion.nav>
  );
}
