"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useSyncExternalStore } from "react";
import { useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { CatPet } from "./CatPet";

const KEY = "tamoney:pet-hidden";
const listeners = new Set<() => void>();
const read = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};
const write = (hidden: boolean) => {
  try {
    localStorage.setItem(KEY, hidden ? "1" : "0");
  } catch {}
  listeners.forEach((l) => l());
};

/** The lucky cat, pinned bottom-right on every page. The ✕ hides it; a small paw button brings it back (choice kept in this browser). */
export function PetDock() {
  const t = useT();
  const hidden = useSyncExternalStore(subscribe, read, () => true); // server: hidden, so nothing flashes before the choice is known
  const setHidden = useCallback((h: boolean) => write(h), []);
  const pos = "fixed right-5 bottom-5 z-30 hidden md:block"; // not on phones

  return (
    <div className={pos}>
      <AnimatePresence mode="wait" initial={false}>
        {hidden ? (
          <motion.button
            key="show"
            type="button"
            onClick={() => setHidden(false)}
            aria-label={t("Tampilkan kucing")}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: "spring", bounce: 0.3, duration: 0.35 }}
            className="flex size-10 items-center justify-center rounded-full bg-card text-on-surface-variant shadow-[0_6px_16px_-6px_rgb(0_0_0/0.35)] hover:bg-surface-dim focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            <Icon name="pets" className="text-[20px]" />
          </motion.button>
        ) : (
          <motion.div
            key="cat"
            initial={{ opacity: 0, y: 24, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.8 }}
            transition={{ type: "spring", bounce: 0.25, duration: 0.45 }}
            className="relative"
          >
            <CatPet className="h-[132px] w-[132px]" />
            <button
              type="button"
              onClick={() => setHidden(true)}
              aria-label={t("Sembunyikan kucing")}
              className="absolute -top-1 -right-1 flex size-7 items-center justify-center rounded-full bg-card text-on-surface-variant shadow-[0_4px_12px_-4px_rgb(0_0_0/0.35)] hover:bg-surface-dim focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <Icon name="close" className="text-[16px]" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
