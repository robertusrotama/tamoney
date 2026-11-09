"use client";

import { useCallback, useEffect, useState } from "react";
import { isMarketOpen } from "@/lib/market-hours";
import type { Quote } from "@/lib/stock-price";

/**
 * Latest prices for some stock codes (from /api/harga, about 10–15 minutes behind). Fetched once when the codes change,
 * then every minute while the tab is visible and the market is open. A failed fetch keeps the last prices and says "stale".
 */
export function useQuotes(symbols: string[]) {
  const key = symbols.join(",");
  const [quotes, setQuotes] = useState<Record<string, number>>({});
  const [at, setAt] = useState<Date | null>(null);
  const [status, setStatus] = useState<"idle" | "ok" | "stale">("idle");

  const load = useCallback(async () => {
    if (!key) return;
    try {
      const res = await fetch(`/api/harga?s=${key}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const { quotes: q } = (await res.json()) as { quotes: Record<string, Quote> };
      const codes = Object.keys(q);
      if (codes.length === 0) return setStatus("stale");
      setQuotes((prev) => ({ ...prev, ...Object.fromEntries(codes.map((c) => [c, q[c].price])) }));
      setAt(new Date(Math.max(...codes.map((c) => new Date(q[c].at).getTime()))));
      setStatus("ok");
    } catch {
      setStatus("stale");
    }
  }, [key]);

  useEffect(() => {
    if (!key) return;
    void load();
    const timer = setInterval(() => document.visibilityState === "visible" && isMarketOpen() && void load(), 60_000);
    return () => clearInterval(timer);
  }, [key, load]);

  return { quotes, at, status, refresh: load };
}
