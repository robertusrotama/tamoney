import { describe, expect, it } from "vitest";
import { averagePrice, investmentInsight, lotsToShares, pctLabel, plLabel, portfolioSummary, positionValue, SYMBOL_RE, tradeAmount } from "./portfolio";
import type { Holding, WalletType } from "./types";

const h = (o: Partial<Holding>): Holding => ({ id: "1", wallet_id: "w", symbol: "BBCA", shares: 1000, avg_price: 9000, last_price: null, last_price_at: null, ...o });

describe("lots", () => {
  it("is 100 shares to the lot", () => {
    expect(lotsToShares(5)).toBe(500);
    expect(tradeAmount(5, 9000)).toBe(4_500_000);
  });
});

describe("averagePrice", () => {
  it("is the price itself from an empty position", () => expect(averagePrice(0, 0, 500, 9000)).toBe(9000));
  it("weights by shares", () => expect(averagePrice(500, 9000, 500, 10000)).toBe(9500));
  it("rounds to whole rupiah", () => expect(averagePrice(300, 9000, 100, 9001)).toBe(9000));
});

describe("positionValue", () => {
  it("prefers the live price, then the stored one, then the average", () => {
    expect(positionValue(h({ last_price: 9500 }), 9600)).toBe(9_600_000);
    expect(positionValue(h({ last_price: 9500 }))).toBe(9_500_000);
    expect(positionValue(h({ last_price: null }))).toBe(9_000_000);
  });
});

describe("portfolioSummary", () => {
  const hs = [h({ last_price: 9500 }), h({ id: "2", symbol: "TLKM", shares: 500, avg_price: 4000, last_price: null })];
  it("sums value, cost and profit; a position never priced counts at cost", () => {
    expect(portfolioSummary(hs)).toEqual({ value: 11_500_000, cost: 11_000_000, pl: 500_000, plPct: 4.55 });
  });
  it("takes live prices by symbol", () => {
    expect(portfolioSummary(hs, { BBCA: 9600 })).toEqual({ value: 11_600_000, cost: 11_000_000, pl: 600_000, plPct: 5.45 });
  });
  it("has no percentage without cost", () => expect(portfolioSummary([])).toEqual({ value: 0, cost: 0, pl: 0, plPct: null }));
});

describe("plLabel", () => {
  it("signs and formats", () => {
    expect(plLabel(1_250_000, 3.2)).toBe("+Rp 1.250.000 (+3,2%)");
    expect(plLabel(-50_000, -1)).toBe("-Rp 50.000 (-1%)");
    expect(plLabel(0, 0)).toBe("Rp 0 (0%)");
    expect(plLabel(5, null)).toBe("+Rp 5");
  });
});

describe("investmentInsight", () => {
  const w = (id: string, type: WalletType, balance: number, archived_at: string | null = null) => ({ id, type, balance, archived_at });
  const wallets = [w("bibit", "investment", 5_000_000), w("stk", "stock", 0), w("old", "investment", 999, "2026-01-01"), w("bca", "bank", 777)];
  const hs = [
    h({ wallet_id: "stk", symbol: "BBCA", shares: 1000, avg_price: 9000, last_price: 5350 }),
    h({ id: "2", wallet_id: "stk", symbol: "TLKM", shares: 500, avg_price: 2000, last_price: 2060 }),
    h({ id: "3", wallet_id: "stk", symbol: "GOTO", shares: 10000, avg_price: 60, last_price: null }),
    h({ id: "4", wallet_id: "gone", symbol: "ASII", shares: 100, avg_price: 5000, last_price: 9999 }),
  ];

  it("is null when there is no investment wallet at all", () => {
    expect(investmentInsight([w("bca", "bank", 5)], [])).toBeNull();
    expect(investmentInsight([w("old", "investment", 5, "2026-01-01")], [])).toBeNull();
  });
  it("adds passive balances and stock positions, leaving out archived wallets and other types", () => {
    const i = investmentInsight(wallets, hs)!;
    expect(i.passive).toBe(5_000_000);
    expect(i.stocks).toEqual({ value: 6_980_000, cost: 10_600_000, pl: -3_620_000, plPct: -34.15 });
    expect(i.total).toBe(11_980_000);
  });
  it("names the best and worst priced position by percentage; a never-priced one is not a mover", () => {
    const i = investmentInsight(wallets, hs)!;
    expect(i.best).toEqual({ symbol: "TLKM", pl: 30_000, plPct: 3 });
    expect(i.worst).toEqual({ symbol: "BBCA", pl: -3_650_000, plPct: -40.56 });
  });
  it("has no worst when only one position is priced, and no movers without positions", () => {
    expect(investmentInsight(wallets, [hs[0]])!.worst).toBeNull();
    expect(investmentInsight(wallets, [hs[0]])!.best?.symbol).toBe("BBCA");
    const none = investmentInsight([w("bibit", "investment", 5_000_000)], [])!;
    expect([none.best, none.worst, none.stocks.plPct, none.total]).toEqual([null, null, null, 5_000_000]);
  });
});

describe("pctLabel", () => {
  it("signs a percentage with a decimal comma, and is empty without one", () => {
    expect([pctLabel(3.2), pctLabel(-1), pctLabel(0), pctLabel(null)]).toEqual(["+3,2%", "-1%", "0%", ""]);
  });
});

describe("SYMBOL_RE", () => {
  it("takes 4–5 capital letters only", () => {
    expect(["BBCA", "GOTOW"].every((s) => SYMBOL_RE.test(s))).toBe(true);
    expect(["bbca", "BB", "BBCA1", " BBCA"].some((s) => SYMBOL_RE.test(s))).toBe(false);
  });
});
