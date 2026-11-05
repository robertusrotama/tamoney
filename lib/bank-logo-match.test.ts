import { describe, expect, it } from "vitest";
import { matchBankLogo, resolveBankLogo } from "./bank-logo-match";

describe("matchBankLogo", () => {
  it.each([
    ["BCA", "bca"],
    ["Tabungan BCA", "bca"],
    ["bri utama", "bri"],
    ["BCA Digital", "bca-digital"],
    ["Bank Raya", "bank-raya"],
    ["Raya", "bank-raya"],
    ["Gaji (Mandiri)", "mandiri"],
    ["CIMB", "cimb-niaga"],
    ["OCBC", "ocbc-nisp"],
  ])("%s -> %s", (name, key) => expect(matchBankLogo(name)?.key).toBe(key));

  it.each(["Tunai", "Dompet harian", "Mas Budi", "Link", ""])("%j has no logo", (name) => expect(matchBankLogo(name)).toBeUndefined());
});

describe("resolveBankLogo", () => {
  it("follows the name when nothing was chosen", () => expect(resolveBankLogo(null, "BRI")?.key).toBe("bri"));
  it("keeps a chosen logo whatever the name says", () => expect(resolveBankLogo("bni", "BRI")?.key).toBe("bni"));
  it('"none" turns the logo off', () => expect(resolveBankLogo("none", "BRI")).toBeUndefined());
});
