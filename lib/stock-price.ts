import { SYMBOL_RE } from "./portfolio";

/**
 * The one place that knows where prices come from: Yahoo Finance's chart endpoint (free, no key, unofficial,
 * IDX data about 10–15 minutes behind). Swap the source here and nothing else changes.
 */
export type Quote = { price: number; at: string };

const MAX_CODES = 20;
const url = (symbol: string) => `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}.JK?interval=1d&range=1d`;

/** The latest price and its time out of a chart response; null when the response has no usable price. */
export function parseChart(json: unknown): Quote | null {
  const meta = (json as { chart?: { result?: { meta?: { regularMarketPrice?: unknown; regularMarketTime?: unknown } }[] | null } } | null)?.chart?.result?.[0]?.meta;
  const price = Math.round(Number(meta?.regularMarketPrice));
  const time = Number(meta?.regularMarketTime);
  if (!(price > 0) || !(time > 0)) return null;
  return { price, at: new Date(time * 1000).toISOString() };
}

/** Prices by code, only for the codes that came back (a failing one never sinks the rest). Malformed codes are never requested. */
export async function fetchQuotes(symbols: string[]): Promise<Record<string, Quote>> {
  const codes = [...new Set(symbols)].filter((s) => SYMBOL_RE.test(s)).slice(0, MAX_CODES);
  const results = await Promise.allSettled(
    codes.map(async (code) => {
      const res = await fetch(url(code), { headers: { "User-Agent": "Mozilla/5.0" }, next: { revalidate: 60 }, signal: AbortSignal.timeout(5000) });
      return res.ok ? parseChart(await res.json()) : null;
    }),
  );
  const out: Record<string, Quote> = {};
  results.forEach((r, i) => {
    if (r.status === "fulfilled" && r.value) out[codes[i]] = r.value;
  });
  return out;
}
