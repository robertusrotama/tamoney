"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LoadingScreen } from "@/components/LoadingScreen";
import { MENU_ROUTES } from "./PrefetchMenus";

const MIN_MS = 2500; // long enough for the 1-2-3 lines to play
const MAX_MS = 15_000; // never trap the user behind a slow or failed prefetch

/**
 * After a full load or sign-in, keeps the loading screen over the app until every menu page has been
 * prefetched (data included), so the first menu switches show pages at once instead of skeletons.
 * Done = a `_rsc` response seen for each menu path. Dev never prefetches, so there it just plays MIN_MS.
 */
export function Warmup() {
  const [warm, setWarm] = useState(false);
  // the rekap story is its own full-screen show with timed slides: never cover its first seconds
  const story = usePathname().startsWith("/rekap");

  useEffect(() => {
    const t0 = performance.now();
    const left = new Set(MENU_ROUTES.filter((r) => r !== location.pathname)); // the open page is already here
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setTimeout(() => setWarm(true), Math.max(0, MIN_MS - (performance.now() - t0)));
    };
    const seen = (name: string) => {
      const url = new URL(name, location.href);
      if (url.origin === location.origin && url.searchParams.has("_rsc")) left.delete(url.pathname);
      if (!left.size) finish();
    };
    const po = new PerformanceObserver((list) => list.getEntries().forEach((e) => seen(e.name)));
    po.observe({ type: "resource", buffered: true });
    const cap = setTimeout(finish, process.env.NODE_ENV === "development" ? MIN_MS : MAX_MS);
    return () => {
      po.disconnect();
      clearTimeout(cap);
    };
  }, []);

  return (
    <AnimatePresence>
      {!warm && !story && (
        <motion.div key="warmup" exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="fixed inset-0 z-[100]">
          <LoadingScreen />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
