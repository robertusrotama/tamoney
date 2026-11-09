import { describe, expect, it } from "vitest";
import { goalTransferError, stockRetypeError, walletError } from "./guards";

describe("stockRetypeError", () => {
  const base = { prevType: "investment", newType: "stock", balance: 0, fundsStock: false } as const;
  it("lets an empty wallet become Investasi Aktif", () => expect(stockRetypeError(base)).toBeNull());
  it("refuses one that still holds money: its balance would drop out of the total", () => {
    expect(stockRetypeError({ ...base, balance: 5_000_000 })).toBe("Kosongkan saldo dompet ini dulu sebelum menjadikannya Investasi Aktif");
    expect(stockRetypeError({ ...base, balance: -1 })).not.toBeNull();
  });
  it("refuses to turn a buying power wallet into a stock or loan wallet", () => {
    expect(stockRetypeError({ ...base, fundsStock: true })).toBe("Dompet ini jadi buying power dompet saham, jenisnya tidak bisa diubah ke itu");
    expect(stockRetypeError({ prevType: "investment", newType: "credit", balance: 0, fundsStock: true })).not.toBeNull();
  });
  it("leaves every other change alone", () => {
    expect(stockRetypeError({ prevType: "investment", newType: "bank", balance: 5_000_000, fundsStock: true })).toBeNull();
    expect(stockRetypeError({ prevType: "stock", newType: "stock", balance: 123, fundsStock: false })).toBeNull();
    expect(stockRetypeError({ prevType: "cash", newType: "credit", balance: 5, fundsStock: false })).toBeNull();
  });
});

describe("walletError", () => {
  it("passes when every wallet is the user's and active", () => {
    expect(walletError(["a", "b"], ["a", "b", "c"])).toBeNull();
  });

  it("rejects a wallet that is archived or someone else's (not in the active list)", () => {
    expect(walletError(["a", "x"], ["a"])).toBe("Dompet tidak ditemukan atau sudah diarsipkan");
  });

  it("lets an edit keep the archived wallet it already had", () => {
    expect(walletError(["old"], [], ["old"])).toBeNull();
    expect(walletError(["other"], [], ["old"])).not.toBeNull();
  });
});

describe("goalTransferError", () => {
  it("one side must be the goal's wallet", () => {
    expect(goalTransferError("jago", "bca", "jago")).toBeNull();
    expect(goalTransferError("jago", "jago", "bca")).toBeNull();
    expect(goalTransferError("jago", "bca", "gopay")).toBe("Goal tidak valid");
  });
});
