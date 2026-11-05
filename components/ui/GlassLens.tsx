"use client";

import { useEffect, useRef } from "react";
import { glassConfig, type GlassSurface } from "@/lib/glass-config";
import { useGlassAppearance, useGlassSupport } from "./useGlass";

type Engine = { setConfig: (c: Record<string, unknown>) => void; destroy: () => void };

/**
 * Real backdrop refraction (quick-liquid) for the `.glass` host this sits in, first child. The engine runs on its
 * own span inside an absolute layer behind the content, so the host's position, transforms and motion animations
 * stay untouched (the engine forces position/overflow on whatever it is given). Renders nothing where refraction
 * isn't supported: the host's own frosted `.glass` is then all there is. While live, the host gets `glass-live`,
 * which turns its own backdrop-filter off (nested backdrop filters see nothing in Chromium).
 * The host needs `relative` or `fixed` plus its own stacking context (`z-0` is enough), must not scroll (the layer
 * would scroll away with the content: put the scrolling in an inner element), and its className must stay static.
 * `bleed` extends the lens that many px below the host, for a host clipped square at the bottom (a sheet at the
 * screen edge) whose lens corners are rounded all round.
 */
export function GlassLens({ surface, radius, bleed = 0 }: { surface: GlassSurface; radius: number; bleed?: number }) {
  const supported = useGlassSupport();
  const appearance = useGlassAppearance();
  const layer = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLSpanElement>(null);
  const engine = useRef<Engine | null>(null);
  const config = useRef({ ...glassConfig(surface, appearance), borderRadius: radius });

  useEffect(() => {
    config.current = { ...glassConfig(surface, appearance), borderRadius: radius };
    engine.current?.setConfig(config.current);
  }, [surface, radius, appearance]);

  useEffect(() => {
    if (!supported) return;
    const host = layer.current?.parentElement;
    let gone = false;
    // Loaded on demand: browsers without refraction never download the engine.
    import("quick-liquid")
      .then(({ LiquidGlassEngine }) => {
        if (gone || !box.current) return;
        engine.current = new LiquidGlassEngine(box.current, config.current);
        host?.classList.add("glass-live"); // only once the lens exists, so the host never goes without glass
      })
      .catch((e) => console.warn("GlassLens: the refraction engine failed, keeping the plain glass", e));
    return () => {
      gone = true;
      engine.current?.destroy();
      engine.current = null;
      host?.classList.remove("glass-live");
    };
  }, [supported]);

  if (!supported) return null;
  return (
    <span ref={layer} aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={bleed ? { bottom: -bleed } : undefined}>
      <span ref={box} className="block size-full" />
    </span>
  );
}
