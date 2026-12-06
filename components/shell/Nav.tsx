"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { isActive, isFramed, NAV_ITEMS, subNavFor } from "./active";

const noop = () => () => {};
const SPRING = { type: "spring", bounce: 0, duration: 0.4 } as const;

/**
 * Canvas + centered desktop workspace (max 1200px) with left/right breathing room over the gradient canvas:
 * - Top bar (desktop): logo left, route sub-menu pill center, notifications + account pill right.
 * - Left vertical icon rail (desktop): 4 main menu icons.
 * - Content area: framed pages share a 3-row 2-column h-dvh grid (row 1 = Saldo card, row 2 = left panel,
 *   row 3 = bottom CTA; col 2 row-span-3 = right column). Non-framed pages scroll normally.
 * - Phones (< 768px): bottom TabBar + FAB, ProfileAccordion on framed pages, compact top bar elsewhere.
 */
export function AppShell({
  bell,
  account,
  profile,
  children,
}: {
  bell: ReactNode;
  account: ReactNode;
  profile: ReactNode;
  children: ReactNode;
}) {
  const framed = isFramed(usePathname());
  return (
    <>
      <div
        className={`mx-auto flex w-full max-w-[1200px] flex-col px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-32 md:px-6 md:py-5 ${
          framed ? "md:h-dvh md:overflow-hidden" : ""
        }`}
      >
        <DesktopTopBar bell={bell} account={account} />

        {!framed && <MobileTopBar bell={bell} />}

        <div className={framed ? "flex min-h-0 flex-1 gap-4" : "flex flex-1 gap-4"}>
          <SideRail />
          <div
            className={
              framed
                ? "grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-4 md:h-full md:grid-cols-[440px_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)_auto]"
                : "min-w-0 flex-1"
            }
          >
            {framed && <div className="md:col-start-1 md:row-start-1">{profile}</div>}
            {children}
          </div>
        </div>
      </div>
      <TabBar />
    </>
  );
}

/** Desktop top header: TaMoney logo on the left, route sub-menu pill in the center, bell + avatar pill on the right. */
function DesktopTopBar({ bell, account }: { bell: ReactNode; account: ReactNode }) {
  return (
    <header className="mb-4 hidden shrink-0 items-center gap-4 md:grid md:grid-cols-[1fr_auto_1fr]">
      <div className="flex items-center">
        <Link
          href="/"
          aria-label="TaMoney"
          className="ml-1.5 flex size-11 shrink-0 items-center justify-center rounded-[14px] focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/logo.png" alt="" width={34} height={34} className="rounded-[8px]" />
        </Link>
      </div>

      <Suspense fallback={<div className="h-12" />}>
        <SubNav />
      </Suspense>

      <div className="flex items-center gap-1 justify-self-end rounded-full bg-card p-1.5 shadow-pop">
        {bell}
        {account}
      </div>
    </header>
  );
}

/** Center top pill showing the active route's sub-menus (Budget/Goals/Tagihan, Saving/Credits/Other, Portofolio/Investasi/Insight). */
function SubNav() {
  const path = usePathname();
  const searchParams = useSearchParams();
  const t = useT();
  const cfg = subNavFor(path, searchParams.get("tab"));
  if (!cfg) return <div />;

  const setTab = (value: string) => {
    const sp = new URLSearchParams(window.location.search);
    sp.set("tab", value);
    window.history.replaceState(null, "", `${window.location.pathname}?${sp}`);
  };

  return (
    <div role="tablist" aria-label={t("Sub-menu")} className="flex items-center gap-1 rounded-full bg-card p-1.5 shadow-pop">
      {cfg.tabs.map((o) => {
        const active = o.value === cfg.active;
        return (
          <motion.button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => setTab(o.value)}
            whileTap={{ scale: 0.96 }}
            className="relative flex h-9 items-center rounded-full px-4 text-[14px] font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            {active && <motion.span layoutId="subnav-pill" transition={SPRING} className="absolute inset-0 rounded-full bg-on-surface" />}
            <span className={`relative ${active ? "text-card" : "text-on-surface-variant hover:text-on-surface"}`}>{t(o.label)}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

/** Desktop left vertical icon rail for the 4 main navigation menus. */
function SideRail() {
  const path = usePathname();
  const t = useT();
  const [hovered, setHovered] = useState<string | null>(null);
  return (
    <nav
      aria-label={t("Navigasi utama")}
      className="hidden shrink-0 flex-col gap-1.5 self-center rounded-[28px] bg-card p-1.5 shadow-pop md:flex"
    >
      {NAV_ITEMS.map((i) => {
        const active = isActive(path, i.href);
        const label = t(i.label);
        const showLabel = hovered === i.href;
        return (
          <motion.div
            key={i.href}
            whileTap={{ scale: 0.92 }}
            onMouseEnter={() => setHovered(i.href)}
            onMouseLeave={() => setHovered((cur) => (cur === i.href ? null : cur))}
            className="relative"
          >
            <Link
              href={i.href}
              prefetch
              aria-current={active ? "page" : undefined}
              aria-label={label}
              onFocus={() => setHovered(i.href)}
              onBlur={() => setHovered((cur) => (cur === i.href ? null : cur))}
              className="relative flex size-11 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
            >
              {active && <motion.span layoutId="rail-pill" transition={SPRING} className="absolute inset-0 rounded-full bg-primary" />}
              <span className={`relative flex ${active ? "text-on-primary" : "text-on-surface-variant hover:text-on-surface"}`}>
                <Icon name={i.icon} filled={active} className="text-[21px]" />
              </span>
            </Link>
            <AnimatePresence>
              {showLabel && (
                <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-full z-30 ml-3 flex items-center">
                  <motion.span
                    initial={{ opacity: 0, x: -6, scale: 0.96 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, x: -6, scale: 0.96 }}
                    transition={SPRING}
                    className="rounded-full bg-card px-3 py-1.5 text-[13px] font-medium whitespace-nowrap text-on-surface shadow-pop"
                  >
                    {label}
                  </motion.span>
                </span>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </nav>
  );
}

/** Compact mobile top bar used only on non-framed pages (framed pages use ProfileAccordion). */
function MobileTopBar({ bell }: { bell: ReactNode }) {
  const t = useT();
  return (
    <nav aria-label={t("Navigasi utama")} className="mb-4 flex items-center justify-between gap-2 rounded-[28px] bg-card py-2 pr-2 pl-4 md:hidden">
      <Link href="/" aria-label="TaMoney" className="flex shrink-0 rounded-[8px] focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/logo.png" alt="" width={28} height={28} />
      </Link>
      <div className="flex items-center gap-1">{bell}</div>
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
 * shrinks to four small icons centered on screen; tapping it in that state only restores it (no navigation).
 */
function TabBar() {
  const path = usePathname();
  const t = useT();
  const [compact, setCompact] = useCompactOnScroll(path);
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  if (!mounted) return null;
  return createPortal(
    // the wrapper keeps clear of the + button while open; the bar centers itself when compact
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] [@media(display-mode:standalone)]:bottom-[max(0.5rem,calc(env(safe-area-inset-bottom)-1rem))] z-40 flex justify-center pl-4 md:hidden ${
        compact ? "pr-4" : "pr-[calc(1rem+68px+0.75rem)]"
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
        className={`pointer-events-auto flex items-center bg-card shadow-pop ${compact ? "h-12 gap-1 p-1.5" : "h-[68px] w-full gap-2 p-2"}`}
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
                  compact ? "size-9 text-[13px]" : "h-[52px] text-[15px]"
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
    </div>,
    document.body,
  );
}
