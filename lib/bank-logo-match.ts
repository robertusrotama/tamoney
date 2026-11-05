import { BANK_LOGOS, bankLogo, type BankLogo } from "./bank-logos";

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);

// What a wallet name may contain to pick a logo: the catalog name, and without the leading "Bank" when what is left is
// distinctive ("Bank Raya" -> "raya", but "Bank Mas" stays whole). Variants "(Alt)/(New)" and ATM networks are skipped.
const CANDIDATES = BANK_LOGOS.filter((l) => l.group !== "jaringan" && !l.name.includes("(")).flatMap((l) => {
  const w = words(l.name);
  const bare = w[0] === "bank" && w.length > 1 ? w.slice(1) : null;
  return [{ logo: l, w }, ...(bare && bare.join("").length >= 4 ? [{ logo: l, w: bare }] : [])];
});

// Short names people actually type, for banks the catalog lists under a longer name.
const ALIASES: Record<string, string> = { cimb: "cimb-niaga", ocbc: "ocbc-nisp", nisp: "ocbc-nisp", bukopin: "kb-bukopin", hana: "keb-hana-bank", panin: "paninbank", sampoerna: "bank-sahabat-sampoerna" };
for (const [alias, key] of Object.entries(ALIASES)) {
  const logo = bankLogo(key);
  if (logo) CANDIDATES.push({ logo, w: [alias] });
}

const hasRun = (hay: string[], needle: string[]) => hay.some((_, i) => needle.every((n, j) => hay[i + j] === n));

/** The logo a wallet name points at ("Tabungan BCA" -> BCA); the longest catalog name wins ("BCA Digital" over "BCA"). */
export function matchBankLogo(name: string): BankLogo | undefined {
  const hay = words(name);
  let best: { logo: BankLogo; len: number } | undefined;
  for (const c of CANDIDATES) {
    const len = c.w.join("").length;
    if (len > (best?.len ?? 0) && hasRun(hay, c.w)) best = { logo: c.logo, len };
  }
  return best?.logo;
}

/** wallets.logo: null = pick from the name, "none" = deliberately no logo, otherwise a catalog key. */
export const resolveBankLogo = (logo: string | null | undefined, name: string) =>
  logo === "none" ? undefined : logo ? bankLogo(logo) : matchBankLogo(name);
