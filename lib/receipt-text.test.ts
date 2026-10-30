import { describe, expect, it } from "vitest";
import { keywordCategory, predict, train } from "./categorize";
import { parseAmount, parseReceiptText } from "./receipt-text";
import type { Category, Wallet } from "./types";

const w = (id: string, name: string, type: Wallet["type"] = "bank") => ({ id, name, type }) as Wallet;
const wallets = [w("bri", "BRI"), w("brib", "BRI Bisnis"), w("bca", "BCA"), w("gopay", "GoPay", "ewallet"), w("cash", "Tunai", "cash")];
const today = "2026-10-30";

describe("parseAmount", () => {
  it("reads rupiah formats", () => {
    expect(parseAmount("Rp 1.250.000,00")).toBe(1_250_000);
    expect(parseAmount("33,000")).toBe(33_000);
    expect(parseAmount("Rp33000")).toBe(33_000);
    expect(parseAmount("abc")).toBeNull();
  });
});

describe("parseReceiptText", () => {
  it("till receipt: TOTAL, not cash or change; shop name; cash wallet", () => {
    const text = `INDOMARET
Jl. Sudirman No. 12 Jakarta
28/10/2026 19:42
INDOMIE GORENG x3      10.500
AQUA 600ML x2           7.000
ROTI TAWAR             15.500
TOTAL                  33.000
TUNAI                  50.000
KEMBALI                17.000`;
    expect(parseReceiptText(text, wallets, today)).toEqual({
      kind: "expense",
      amount: 33_000,
      date: "2026-10-28",
      note: "Indomaret",
      walletId: "cash",
      toWalletId: null,
    });
  });

  it("BRImo transfer: amount below its label, recipient, BRI (not BRI Bisnis)", () => {
    const text = `BRImo
Transaksi Berhasil
29 Okt 2026, 08:15:22 WIB
Nominal
Rp250.000
Biaya Admin
Rp0
Penerima
BUDI SANTOSO
Bank BCA - 1234567890`;
    expect(parseReceiptText(text, wallets, today)).toMatchObject({
      kind: "expense",
      amount: 250_000,
      date: "2026-10-29",
      note: "Transfer ke Budi Santoso",
      walletId: "bri",
    });
  });

  it("top up GoPay from BRI is a transfer between own wallets", () => {
    const text = `BRImo
Top Up GoPay Berhasil
Total Transaksi Rp101.000
30/10/2026`;
    expect(parseReceiptText(text, wallets, today)).toMatchObject({ kind: "transfer", amount: 101_000, walletId: "bri", toWalletId: "gopay" });
  });

  it("BCA mobile in English: IDR amount without a label, beneficiary", () => {
    const text = `15:45
Transfer Successful
28 Oct 2026 15:45:16
IDR 1,500,000.00
Beneficiary Name
NURLIA SIMANULLANG
Beneficiary Account
552 - 059 - 6650
Transaction Type
Transfer to BCA Account
Done`;
    expect(parseReceiptText(text, wallets, today)).toMatchObject({
      kind: "expense",
      amount: 1_500_000,
      date: "2026-10-28",
      note: "Transfer ke Nurlia Simanullang",
      walletId: "bca",
    });
  });

  it("restaurant bill: the bottom-most total, not the first menu price", () => {
    const text = `KOPI KENANGAN
Table 12
1 Kopi Kenangan Mantan   25.000
2 Nasi Goreng Spesial    90.000
1 Es Teh                 12.000
Subtotal                127.000
Service 5%                6.350
PB1 10%                  13.335
Total                   146.685
Cash                    150.000
Change                    3.315`;
    expect(parseReceiptText(text, wallets, today)?.amount).toBe(146_685);
  });

  it("restaurant bill read column by column (Live Text): total + change = cash", () => {
    const text = `BAKMI GM
Bakmi Ayam
Pangsit Goreng
Es Jeruk
Subtotal
Total
Cash
Change
45.000
32.000
18.000
95.000
95.000
100.000
5.000`;
    expect(parseReceiptText(text, wallets, today)?.amount).toBe(95_000);
  });

  it("incoming money is income", () => {
    expect(parseReceiptText("BCA\nTransfer Masuk\nRp 1.500.000\nPengirim: Sari", wallets, today)).toMatchObject({
      kind: "income",
      amount: 1_500_000,
      note: "Dari Sari",
      walletId: "bca",
    });
  });

  it("ignores future dates and returns null without an amount", () => {
    expect(parseReceiptText("TOTAL 20.000\n01/12/2026", wallets, today)?.date).toBeNull();
    expect(parseReceiptText("hello world", wallets, today)).toBeNull();
  });
});

describe("categorize", () => {
  const cats = [
    { id: "food", kind: "expense", name: "Makan & Minum" },
    { id: "groc", kind: "expense", name: "Groceries" },
    { id: "trans", kind: "expense", name: "Transportasi" },
  ] as Category[];

  it("learns from history", () => {
    const m = train([
      { text: "Kopi Kenangan latte", categoryId: "food" },
      { text: "Bakso Pak Kumis", categoryId: "food" },
      { text: "Grab ke kantor", categoryId: "trans" },
      { text: "Grab pulang", categoryId: "trans" },
    ]);
    const allowed = new Set(["food", "groc", "trans"]);
    expect(predict(m, "GRAB 12.000", allowed)).toBe("trans");
    expect(predict(m, "kopi susu", allowed)).toBe("food");
    expect(predict(m, "sesuatu baru", allowed)).toBeNull();
  });

  it("falls back to known merchants", () => {
    expect(keywordCategory("INDOMARET Jl. Sudirman", cats)).toBe("groc");
    expect(keywordCategory("nothing here", cats)).toBeNull();
  });
});
