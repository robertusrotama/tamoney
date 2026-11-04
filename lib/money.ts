// Manual formatting: Intl "id-ID" output varies by runtime (NBSP, "Rp" spacing).
export function formatRupiah(n: number): string {
  const digits = String(Math.abs(Math.trunc(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${n < 0 ? "-" : ""}Rp ${digits}`;
}

export function parseRupiah(input: string): number | null {
  const s = input.replace(/rp/i, "").replace(/[\s.]/g, "");
  return /^\d+$/.test(s) ? Number(s) : null;
}

/**
 * Keypad result: "20000+5.000-1000" → 24000, "10000+2×5000" → 20000 (× ÷ bind tighter than + −).
 * Dots are ignored, a trailing operator and a ÷0 are dropped, the total is rounded and never below 0.
 */
export function sumExpr(expr: string): number {
  let total = 0;
  for (const [, sign, term] of expr.replace(/\./g, "").matchAll(/([+-]?)(\d[\d×÷]*)/g)) {
    const nums = term.match(/\d+/g)!.map(Number);
    const ops = term.match(/[×÷]/g) ?? [];
    const value = nums.slice(1).reduce((v, n, i) => (ops[i] === "×" ? v * n : n === 0 ? v : v / n), nums[0]);
    total += sign === "-" ? -value : value;
  }
  return Math.max(0, Math.round(total));
}

const UNITS = { id: ["rb", "jt", "M", "T"], en: ["K", "M", "B", "T"] } as const;

/**
 * Short amount for tight spots: 1.250.000 → "1,25 jt" (id) / "1.25M" (en). Two decimals at most;
 * `exact` is false when that rounded something away, so the caller can show the full figure too.
 */
export function compactRupiah(n: number, lang: "id" | "en" = "id"): { text: string; exact: boolean } {
  const tier = Math.min(4, Math.floor(Math.log10(Math.max(1, Math.abs(n))) / 3));
  if (tier === 0) return { text: String(n), exact: true };
  const unit = 10 ** (tier * 3);
  const value = Math.round((n / unit) * 100) / 100;
  const num = String(value).replace(".", lang === "id" ? "," : ".");
  return { text: lang === "id" ? `${num} ${UNITS.id[tier - 1]}` : `${num}${UNITS.en[tier - 1]}`, exact: value * unit === n };
}
