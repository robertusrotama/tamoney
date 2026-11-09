import { describe, expect, it } from "vitest";
import { billSchema, budgetSettingsSchema, buySchema, cardSchema, goalSchema, holdingEditSchema, sellSchema, passwordSchema, profileSchema, payBillSchema, salarySchema, transferSchema, txSchema, usernameSchema, walletSchema } from "./validation";

const A = "6f1c2b9e-3a4d-4c5e-8f70-1a2b3c4d5e6f";
const B = "7a2d3c0f-4b5e-4d6f-9081-2b3c4d5e6f70";
const okTx = { kind: "expense", amount: "50.000", wallet_id: A, category_id: B, occurred_at: "2026-10-29" };
const okTransfer = { amount: "100000", wallet_id: A, to_wallet_id: B, occurred_at: "2026-10-29" };

describe("txSchema", () => {
  it("parses a formatted rupiah amount", () => {
    expect(txSchema.safeParse(okTx).data?.amount).toBe(50000);
  });

  it("rejects zero, decimals, empty, text and amounts above 1 trillion", () => {
    for (const amount of ["0", "1,5", "", "abc", "1000000000001"]) {
      expect(txSchema.safeParse({ ...okTx, amount }).success).toBe(false);
    }
  });

  it("rejects a malformed date", () => {
    expect(txSchema.safeParse({ ...okTx, occurred_at: "29/10/2026" }).success).toBe(false);
  });
});

describe("transferSchema", () => {
  it("rejects transferring to the same wallet", () => {
    expect(transferSchema.safeParse(okTransfer).success).toBe(true);
    expect(transferSchema.safeParse({ ...okTransfer, to_wallet_id: A }).success).toBe(false);
    expect(transferSchema.safeParse({ ...okTransfer, to_wallet_id: A, goal_id: "g1" }).success).toBe(true);
  });
});

describe("walletSchema", () => {
  it("requires a name of 1-50 characters", () => {
    expect(walletSchema.safeParse({ name: "BCA", type: "bank", balance: "0" }).success).toBe(true);
    expect(walletSchema.safeParse({ name: "  ", type: "cash", balance: "0" }).success).toBe(false);
    expect(walletSchema.safeParse({ name: "x".repeat(51), type: "cash", balance: "0" }).success).toBe(false);
  });

  it("allows an empty balance as 0", () => {
    expect(walletSchema.safeParse({ name: "Tunai", type: "cash", balance: "" }).data?.balance).toBe(0);
  });

  it("lets the balance be left out (the form omits it when the type moves between loan and non-loan)", () => {
    expect(walletSchema.safeParse({ name: "Kartu", type: "bank" }).data?.balance).toBe(0);
  });

  it("accepts the Pay Later type and rejects unknown ones", () => {
    expect(walletSchema.safeParse({ name: "Shopee PayLater", type: "paylater", balance: "" }).success).toBe(true);
    expect(walletSchema.safeParse({ name: "X", type: "bukan-tipe", balance: "" }).success).toBe(false);
  });

  it("makes an active investment wallet name its buying power wallet", () => {
    const stock = { name: "Ajaib Saham", type: "stock" };
    expect(walletSchema.safeParse(stock).success).toBe(false);
    expect(walletSchema.safeParse(stock).error?.issues[0].message).toBe("Pilih dompet buying power");
    const ok = walletSchema.safeParse({ ...stock, funding_wallet_id: A });
    expect(ok.data?.funding_wallet_id).toBe(A);
    expect(ok.data?.balance).toBe(0);
  });

  it("drops the buying power wallet on every other type", () => {
    expect(walletSchema.safeParse({ name: "Tunai", type: "cash", funding_wallet_id: A }).data?.funding_wallet_id).toBeNull();
  });

  it("reads the credit limit: empty = none, formatted rupiah, never negative", () => {
    const base = { name: "Kartu", type: "credit", balance: "" };
    expect(walletSchema.safeParse(base).data?.credit_limit).toBeNull();
    expect(walletSchema.safeParse({ ...base, credit_limit: "" }).data?.credit_limit).toBeNull();
    expect(walletSchema.safeParse({ ...base, credit_limit: "5.000.000" }).data?.credit_limit).toBe(5_000_000);
    expect(walletSchema.safeParse({ ...base, credit_limit: "-1" }).success).toBe(false);
  });
});

describe("stock trade schemas", () => {
  const buy = { wallet_id: A, symbol: " bbca ", lots: "5", price: "9.000", occurred_at: "2026-11-09" };

  it("cleans the code and reads lots and price", () => {
    const d = buySchema.safeParse(buy).data;
    expect([d?.symbol, d?.lots, d?.price]).toEqual(["BBCA", 5, 9000]);
  });
  it("marks shares held from before (no buying power used) only when ticked", () => {
    expect(buySchema.safeParse(buy).data?.held).toBeUndefined();
    expect(buySchema.safeParse({ ...buy, held: "1" }).data?.held).toBe("1");
  });
  it("rejects a bad code, lots that are not whole and positive, and a price below 1", () => {
    for (const bad of [{ symbol: "BB" }, { symbol: "BBCA1" }, { lots: "0" }, { lots: "1.5" }, { lots: "-2" }, { lots: "" }, { price: "0" }, { price: "-5" }])
      expect(buySchema.safeParse({ ...buy, ...bad }).success).toBe(false);
  });
  it("applies the same lots and price rules to selling and to corrections", () => {
    const sell = { holding_id: A, lots: "3", price: "9.500", occurred_at: "2026-11-09" };
    expect(sellSchema.safeParse(sell).data).toMatchObject({ lots: 3, price: 9500 });
    expect(sellSchema.safeParse({ ...sell, lots: "0" }).success).toBe(false);
    expect(holdingEditSchema.safeParse({ id: A, lots: "10", avg_price: "9.000" }).data).toMatchObject({ lots: 10, avg_price: 9000 });
    expect(holdingEditSchema.safeParse({ id: A, lots: "0", avg_price: "9.000" }).success).toBe(false);
    expect(holdingEditSchema.safeParse({ id: A, lots: "10", avg_price: "0" }).success).toBe(false);
  });
});

describe("salarySchema", () => {
  const ok = { month: "2026-10", amount: "12.000.000", wallet_id: A, occurred_at: "2026-10-25", alloc: { [B]: "12.000.000" } };
  it("parses salary and allocations", () => {
    const d = salarySchema.safeParse(ok).data;
    expect(d?.amount).toBe(12_000_000);
    expect(d?.alloc).toEqual({ [B]: 12_000_000 });
  });
  it("rejects a bad month", () => expect(salarySchema.safeParse({ ...ok, month: "2026-13" }).success).toBe(false));
  it("rejects allocations that do not add up", () => {
    const r = salarySchema.safeParse({ ...ok, alloc: { [B]: "11.000.000" } });
    expect(r.error?.issues[0].message).toBe("Total alokasi harus sama dengan gaji");
  });
});

describe("budgetSettingsSchema", () => {
  const pos = (name: string, pct_bp: number, is_savings = false, category_ids: string[] = []) => ({ id: null, name, icon: "savings", pct_bp, is_savings, category_ids });
  const ok = { payday: 25, groups: [pos("Tabungan", 3333, true), pos("Makan", 6667, false, [A]), pos("Lain", 0, false, [B])] };
  const msg = (v: unknown) => budgetSettingsSchema.safeParse(v).error?.issues[0].message;

  it("accepts a valid setup", () => expect(budgetSettingsSchema.safeParse(ok).success).toBe(true));
  it("total must be exactly 100%", () =>
    expect(msg({ ...ok, groups: [pos("Tabungan", 3323, true), ok.groups[1], ok.groups[2]] })).toBe("Total persentase harus 100%"));
  it("rejects percentages outside 0–100", () => {
    expect(budgetSettingsSchema.safeParse({ ...ok, groups: [pos("Tabungan", 10001, true), pos("Makan", -1)] }).success).toBe(false);
  });
  it("needs exactly one savings pos", () => {
    expect(msg({ ...ok, groups: [pos("A", 5000), pos("B", 5000)] })).toBe("Harus ada tepat satu pos Tabungan");
    expect(msg({ ...ok, groups: [pos("A", 5000, true), pos("B", 5000, true)] })).toBe("Harus ada tepat satu pos Tabungan");
  });
  it("a category sits in one pos only", () =>
    expect(msg({ ...ok, groups: [pos("Tabungan", 3333, true, [A]), pos("Makan", 6667, false, [A])] })).toBe("Satu kategori hanya boleh di satu pos"));
  it("payday is 1–28", () => expect(budgetSettingsSchema.safeParse({ ...ok, payday: 29 }).success).toBe(false));
});

describe("billSchema / payBillSchema", () => {
  const netflix = { name: "Netflix", icon: "subscriptions", amount: "186.000", category_id: A, wallet_id: B, cadence: "monthly", next_due: "2026-11-05", remind_days: "3" };
  it("accepts a monthly bill", () => expect(billSchema.safeParse(netflix).data).toMatchObject({ amount: 186_000, remind_days: 3 }));
  it("auto debit is off unless sent as 1", () => {
    expect(billSchema.safeParse(netflix).data?.auto_debit).toBe(false);
    expect(billSchema.safeParse({ ...netflix, auto_debit: "1" }).data?.auto_debit).toBe(true);
    expect(billSchema.safeParse({ ...netflix, auto_debit: "x" }).success).toBe(false);
  });
  it("reminds 0–14 days ahead", () => expect(billSchema.safeParse({ ...netflix, remind_days: "15" }).success).toBe(false));
  it("pay amount must be positive", () =>
    expect(payBillSchema.safeParse({ bill_id: A, due: "2026-11-05", amount: "0", wallet_id: B, occurred_at: "2026-10-29" }).success).toBe(false));
});

describe("goalSchema", () => {
  const ok = { name: "Dana Darurat", icon: "savings", target: "24.000.000", initial_amount: "", due_date: "2027-04-30", monthly_amount: "", wallet_id: A, source_wallet_id: B };
  it("accepts a goal with a due date", () => expect(goalSchema.safeParse(ok).data).toMatchObject({ target: 24_000_000, initial_amount: 0, monthly_amount: null }));
  it("needs a due date or a monthly amount", () =>
    expect(goalSchema.safeParse({ ...ok, due_date: "" }).error?.issues[0].message).toBe("Isi due date atau setoran bulanan"));
  it("rejects a zero target", () => expect(goalSchema.safeParse({ ...ok, target: "0" }).success).toBe(false));
  it("allows already having more than the target", () => expect(goalSchema.safeParse({ ...ok, initial_amount: "30.000.000" }).success).toBe(true));
  it("may be funded from its own wallet", () => expect(goalSchema.safeParse({ ...ok, source_wallet_id: A }).success).toBe(true));
});

describe("profileSchema / passwordSchema", () => {
  it("accepts a name with an emoji avatar", () =>
    expect(profileSchema.safeParse({ display_name: " Tama ", avatar: "🦊", avatar_color: "orange" }).data).toEqual({ display_name: "Tama", avatar: "🦊", avatar_color: "orange" }));
  it("no avatar falls back to the initial", () => expect(profileSchema.safeParse({ display_name: "Tama", avatar: "", avatar_color: "" }).data?.avatar).toBeNull());
  it("rejects an unknown color", () => expect(profileSchema.safeParse({ display_name: "Tama", avatar: "🦊", avatar_color: "neon" }).success).toBe(false));
  const pw = { current: "lama-123456", password: "baru-123456", confirm: "baru-123456" };
  it("accepts a new password", () => expect(passwordSchema.safeParse(pw).success).toBe(true));
  it("needs 8+ characters", () => expect(passwordSchema.safeParse({ ...pw, password: "pendek", confirm: "pendek" }).error?.issues[0].message).toBe("Password minimal 8 karakter"));
  it("confirmation must match", () => expect(passwordSchema.safeParse({ ...pw, confirm: "lain-123456" }).error?.issues[0].message).toBe("Konfirmasi password tidak sama"));
  it("must differ from the current one", () =>
    expect(passwordSchema.safeParse({ current: pw.password, password: pw.password, confirm: pw.password }).error?.issues[0].message).toBe("Password baru harus berbeda"));
});

describe("usernameSchema", () => {
  const parse = (username: string) => usernameSchema.safeParse({ username });
  it("trims and lowercases", () => expect(parse("  Tama_01 ").data).toEqual({ username: "tama_01" }));
  it("allows dots and underscores", () => expect(parse("ta.ma_1").success).toBe(true));
  it("needs 3+ characters", () => expect(parse("ab").error?.issues[0].message).toBe("Username minimal 3 karakter"));
  it("allows at most 20", () => expect(parse("a".repeat(21)).error?.issues[0].message).toBe("Username maksimal 20 karakter"));
  it("rejects @, spaces and other symbols", () => {
    for (const bad of ["a@b.com", "tama money", "tama-01", "tamá"]) expect(parse(bad).error?.issues[0].message).toBe("Username hanya boleh huruf, angka, titik, dan garis bawah");
  });
});

describe("cardSchema", () => {
  it("accepts a valid card, spaces removed", () =>
    expect(cardSchema.safeParse({ card_number: "4111 1111 1111 1111", card_expiry: "08/29", card_holder: " Tama " }).data).toEqual({ number: "4111111111111111", expiry: "08/29", holder: "TAMA" }));
  it("rejects a mistyped number (Luhn)", () => expect(cardSchema.safeParse({ card_number: "4111 1111 1111 1112", card_expiry: "08/29", card_holder: "" }).error?.issues[0].message).toBe("Nomor kartu tidak valid"));
  it("rejects month 13", () => expect(cardSchema.safeParse({ card_number: "4111111111111111", card_expiry: "13/29", card_holder: "" }).success).toBe(false));
});

describe("txSchema: tagih ke teman", () => {
  it("reads the owed amount and who", () =>
    expect(txSchema.safeParse({ ...okTx, amount: "200.000", owed: "1", owed_amount: "150.000", owed_note: " Budi, Sari " }).data).toMatchObject({ owed_amount: 150_000, owed_note: "Budi, Sari" }));
  it("a blank amount means owed with no nominal yet", () =>
    expect(txSchema.safeParse({ ...okTx, amount: "200.000", owed: "1", owed_amount: "" }).data).toMatchObject({ owed_amount: 0 }));
  it("unticked means nothing is owed", () => expect(txSchema.safeParse({ ...okTx, owed_amount: "150.000" }).data).toMatchObject({ owed_amount: null, owed_note: null }));
  it("cannot be more than the expense", () =>
    expect(txSchema.safeParse({ ...okTx, amount: "100.000", owed: "1", owed_amount: "150.000" }).error?.issues[0].message).toBe("Yang ditagih melebihi total"));
});
