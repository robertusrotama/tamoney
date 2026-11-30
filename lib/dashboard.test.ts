import { describe, expect, it } from "vitest";
import { assetBreakdown, monthlyCashflow, savingRate } from "./dashboard";
import type { Holding, Wallet } from "./types";

const w = (over: Partial<Wallet>): Wallet => ({
  id: "w1",
  name: "BCA",
  type: "bank",
  initial_balance: 0,
  archived_at: null,
  balance: 0,
  color: "blue",
  pattern: "plain",
  logo: null,
  card_last4: null,
  credit_limit: null,
  funding_wallet_id: null,
  invested: null,
  ...over,
});

const h = (over: Partial<Holding>): Holding => ({
  id: "h1",
  wallet_id: "ws",
  symbol: "BBCA",
  shares: 100,
  avg_price: 9000,
  last_price: 10000,
  last_price_at: null,
  ...over,
});

describe("monthlyCashflow", () => {
  it("builds N contiguous months ending at endMonth, ignores transfers, and subtracts refunds from expense", () => {
    const rows = [
      { occurred_at: "2026-09-10T05:00:00Z", kind: "income", amount: 10_000_000 },
      { occurred_at: "2026-09-12T05:00:00Z", kind: "expense", amount: 3_000_000 },
      { occurred_at: "2026-09-13T05:00:00Z", kind: "income", amount: 500_000, reimburses_id: "tx-1" },
      { occurred_at: "2026-09-15T05:00:00Z", kind: "transfer", amount: 2_000_000 },
      { occurred_at: "2026-11-01T05:00:00Z", kind: "expense", amount: 1_200_000 },
    ];
    expect(monthlyCashflow(rows, "2026-11", 3)).toEqual([
      { month: "2026-09", income: 10_000_000, expense: 2_500_000, net: 7_500_000 },
      { month: "2026-10", income: 0, expense: 0, net: 0 },
      { month: "2026-11", income: 0, expense: 1_200_000, net: -1_200_000 },
    ]);
  });
});

describe("assetBreakdown", () => {
  it("computes netWorth from saving, other, passive investment, stock holdings, minus credit used, skipping archived wallets", () => {
    const wallets = [
      w({ id: "w1", type: "bank", balance: 10_000_000 }),
      w({ id: "w2", type: "ewallet", balance: 1_500_000 }),
      w({ id: "w3", type: "cash", balance: 500_000 }),
      w({ id: "w4", type: "investment", balance: 5_000_000 }),
      w({ id: "ws", type: "stock", balance: 0 }),
      w({ id: "wc", type: "credit", balance: -2_000_000, credit_limit: 10_000_000 }),
      w({ id: "wa", type: "bank", balance: 99_000_000, archived_at: "2026-01-01T00:00:00Z" }),
    ];
    const holdings = [h({ wallet_id: "ws", shares: 200, avg_price: 9000, last_price: 10000 })]; // value 2_000_000, cost 1_800_000, pl +200_000
    const res = assetBreakdown(wallets, holdings);
    expect(res).toEqual({
      saving: 11_500_000,
      other: 500_000,
      investPassive: 5_000_000,
      investStock: 2_000_000,
      investPl: 200_000,
      investPlPct: 11.11,
      totalAssets: 19_000_000,
      debtUsed: 2_000_000,
      debtLimit: 10_000_000,
      netWorth: 17_000_000,
    });
  });
});

describe("savingRate", () => {
  it("returns null when income is zero or negative, otherwise integer percentage saved", () => {
    expect(savingRate(0, 500_000)).toBeNull();
    expect(savingRate(-100, 0)).toBeNull();
    expect(savingRate(10_000_000, 7_500_000)).toBe(25);
    expect(savingRate(5_000_000, 6_000_000)).toBe(-20);
  });
});
