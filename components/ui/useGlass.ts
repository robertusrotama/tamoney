"use client";

import { useSyncExternalStore } from "react";
import type { GlassAppearance } from "@/lib/glass-config";
import { supportsRefraction } from "@/lib/glass-support";

const REDUCED = "(prefers-reduced-transparency: reduce)";
const DARK = "(prefers-color-scheme: dark)";

/** True only where real refraction renders (Chromium, transparency allowed). The server always says false, so the lens never causes a hydration mismatch. */
export function useGlassSupport(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(REDUCED);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => {
      const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
      return supportsRefraction({
        cssSupports: (p, v) => CSS.supports(p, v),
        chromium: !!brands?.some((b) => b.brand === "Chromium"),
        reducedTransparency: window.matchMedia(REDUCED).matches,
      });
    },
    () => false,
  );
}

/** The app's theme: <html data-theme="light|dark"> when chosen, otherwise the system setting. Follows both. */
export function useGlassAppearance(): GlassAppearance {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(DARK);
      mq.addEventListener("change", onChange);
      const mo = new MutationObserver(onChange);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      return () => {
        mq.removeEventListener("change", onChange);
        mo.disconnect();
      };
    },
    () => {
      const chosen = document.documentElement.dataset.theme;
      return chosen === "light" || chosen === "dark" ? chosen : window.matchMedia(DARK).matches ? "dark" : "light";
    },
    () => "light",
  );
}
