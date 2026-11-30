import { describe, expect, it } from "vitest";
import { balanceCarriesOver, canTransact, defaultTypeForTab, investTab, touchesStock, GROUP_TYPES, isLoan, loanUsage, shownBalance, storedBalance, totalBalance, walletGroup, walletTab } from "./wallet-groups";

describe("walletGroup", () => {
  it("puts debit and e-wallet in Saving", () => {
    expect(["bank", "ewallet"].map((t) => walletGroup(t as never))).toEqual(["saving", "saving"]);
  });
  it("puts cash in Other, with the rest", () => {
    expect(walletGroup("cash")).toBe("other");
    expect(walletGroup("other")).toBe("other");
  });
  it("puts credit cards and Pay Later in Loan", () => {
    expect(walletGroup("credit")).toBe("loan");
    expect(walletGroup("paylater")).toBe("loan");
  });
  it("puts passive investments in Investasi and active ones (stocks) in Portofolio, both on the Investasi page", () => {
    expect(walletGroup("investment")).toBe("investasi");
    expect(walletGroup("stock")).toBe("portofolio");
    expect(isLoan("stock")).toBe(false);
  });
  it("knows which types are loans", () => {
    expect([isLoan("credit"), isLoan("paylater"), isLoan("bank")]).toEqual([true, true, false]);
  });
});

describe("GROUP_TYPES", () => {
  it("orders the types inside each group", () => {
    expect(GROUP_TYPES.saving).toEqual(["bank", "ewallet"]);
    expect(GROUP_TYPES.loan).toEqual(["credit", "paylater"]);
    expect(GROUP_TYPES.other).toEqual(["cash", "other"]);
    expect(GROUP_TYPES.investasi).toEqual(["investment"]);
    expect(GROUP_TYPES.portofolio).toEqual(["stock"]);
  });
  it("lists every wallet type exactly once", () => {
    expect(Object.values(GROUP_TYPES).flat().sort()).toEqual(["bank", "cash", "credit", "ewallet", "investment", "other", "paylater", "stock"]);
  });
});

describe("walletTab", () => {
  it("accepts the three tabs", () => {
    expect([walletTab("saving"), walletTab("loan"), walletTab("other")]).toEqual(["saving", "loan", "other"]);
  });
  it("falls back to Saving", () => {
    expect([walletTab(undefined), walletTab(null), walletTab(""), walletTab("x")]).toEqual(["saving", "saving", "saving", "saving"]);
  });
});

describe("investTab", () => {
  it("accepts the three Investasi tabs", () => {
    expect([investTab("investasi"), investTab("portofolio"), investTab("insight")]).toEqual(["investasi", "portofolio", "insight"]);
  });
  it("falls back to Portofolio", () => {
    expect([investTab(undefined), investTab(null), investTab(""), investTab("saving")]).toEqual(["portofolio", "portofolio", "portofolio", "portofolio"]);
  });
});

describe("totalBalance", () => {
  it("leaves loan wallets out but keeps investments", () => {
    const wallets = [
      { type: "bank" as const, balance: 1000 },
      { type: "investment" as const, balance: 500 },
      { type: "credit" as const, balance: -300 },
      { type: "paylater" as const, balance: -200 },
    ];
    expect(totalBalance(wallets)).toBe(1500);
  });
  it("is 0 for no wallets", () => expect(totalBalance([])).toBe(0));
});

describe("loanUsage", () => {
  it("reads used and available from the balance and the limit", () => {
    expect(loanUsage(-300, 1000)).toEqual({ used: 300, available: 700 });
    expect(loanUsage(0, 1000)).toEqual({ used: 0, available: 1000 });
  });
  it("never goes negative: over the limit leaves 0 available", () => {
    expect(loanUsage(-1500, 1000)).toEqual({ used: 1500, available: 0 });
  });
  it("treats an overpaid card (positive balance) as nothing used", () => {
    expect(loanUsage(200, 1000)).toEqual({ used: 0, available: 1000 });
  });
  it("has no available figure without a limit", () => {
    expect(loanUsage(-300, null)).toEqual({ used: 300, available: null });
  });
});

describe("balanceCarriesOver", () => {
  it("is true while the wallet stays on the same side (loan or not)", () => {
    expect(balanceCarriesOver("credit", "paylater")).toBe(true);
    expect(balanceCarriesOver("bank", "cash")).toBe(true);
    expect(balanceCarriesOver("investment", "ewallet")).toBe(true);
  });
  it("is false when a wallet moves between loan and non-loan: the number would flip meaning", () => {
    expect(balanceCarriesOver("credit", "bank")).toBe(false);
    expect(balanceCarriesOver("cash", "paylater")).toBe(false);
  });
});

describe("stock wallets are not for manual transactions", () => {
  // Their value comes from the positions: an income, expense or transfer on them would change no balance.
  it("canTransact is false only for stock", () => {
    expect(["cash", "bank", "ewallet", "credit", "paylater", "investment", "other"].every((t) => canTransact(t as never))).toBe(true);
    expect(canTransact("stock")).toBe(false);
  });
  const wallets = [
    { id: "rdn", type: "investment" as const },
    { id: "stk", type: "stock" as const },
    { id: "bca", type: "bank" as const },
  ];
  it("touchesStock sees a stock wallet on either side of a transaction", () => {
    expect(touchesStock({ wallet_id: "rdn", to_wallet_id: "stk" }, wallets)).toBe(true); // Beli
    expect(touchesStock({ wallet_id: "stk", to_wallet_id: "rdn" }, wallets)).toBe(true); // Jual
    expect(touchesStock({ wallet_id: "bca", to_wallet_id: "rdn" }, wallets)).toBe(false);
    expect(touchesStock({ wallet_id: "bca", to_wallet_id: null }, wallets)).toBe(false);
  });
});

describe("defaultTypeForTab", () => {
  it("opens the add form on a type of the tab you are looking at", () => {
    expect(["saving", "loan", "other", "investasi", "portofolio"].map((g) => defaultTypeForTab(g as never))).toEqual(["bank", "credit", "cash", "investment", "stock"]);
  });
  it("every default belongs to its own tab", () => {
    for (const g of ["saving", "loan", "other", "investasi", "portofolio"] as const) expect(walletGroup(defaultTypeForTab(g))).toBe(g);
  });
});

describe("storedBalance / shownBalance", () => {
  it("stores a loan's used amount as a negative balance", () => {
    expect(storedBalance("credit", 300)).toBe(-300);
    expect(storedBalance("paylater", 300)).toBe(-300);
    expect(storedBalance("bank", 300)).toBe(300);
  });
  it("never stores -0", () => {
    expect(Object.is(storedBalance("credit", 0), 0)).toBe(true);
  });
  it("shows a loan's balance as the amount used", () => {
    expect(shownBalance("credit", -300)).toBe(300);
    expect(shownBalance("paylater", 200)).toBe(0);
    expect(shownBalance("bank", -50)).toBe(-50);
  });
});
