import { formatRupiah } from "./money";
import type { Holding } from "./types";

export const LOT = 100; // lembar per lot (BEI)
/** BEI codes: 4 letters, 5 for warrants. */
export const SYMBOL_RE = /^[A-Z]{4,5}$/;

export const lotsToShares = (lots: number) => lots * LOT;
export const tradeAmount = (lots: number, price: number) => lotsToShares(lots) * price;

/** Average buy price after adding shares: weighted by shares, whole rupiah. */
export const averagePrice = (oldShares: number, oldAvg: number, addShares: number, price: number) =>
  Math.round((oldShares * oldAvg + addShares * price) / (oldShares + addShares));

type Priced = Pick<Holding, "shares" | "avg_price" | "last_price">;
/** Worth now: the live price, else the last stored one, else what it cost (never priced yet). */
export const positionValue = (h: Priced, live?: number | null) => h.shares * (live ?? h.last_price ?? h.avg_price);

/** Gain or loss as a percentage of its cost, 2 decimals; null without a cost. */
export const plPercent = (pl: number, cost: number) => (cost === 0 ? null : Math.round((pl / cost) * 10000) / 100);

export function portfolioSummary(hs: Holding[], live: Record<string, number> = {}): { value: number; cost: number; pl: number; plPct: number | null } {
  const value = hs.reduce((s, h) => s + positionValue(h, live[h.symbol]), 0);
  const cost = hs.reduce((s, h) => s + h.shares * h.avg_price, 0);
  return { value, cost, pl: value - cost, plPct: plPercent(value - cost, cost) };
}

const sign = (n: number) => (n > 0 ? "+" : "");

/** "+3,2%" (empty without a cost to compare to). */
export const pctLabel = (plPct: number | null) => (plPct === null ? "" : `${sign(plPct)}${String(plPct).replace(".", ",")}%`);

/** "+Rp 1.250.000 (+3,2%)": profit or loss with its percentage (omitted without a cost). */
export const plLabel = (pl: number, plPct: number | null) => `${sign(pl)}${formatRupiah(pl)}${plPct === null ? "" : ` (${pctLabel(plPct)})`}`;
