// Manual formatting: Intl "id-ID" output varies by runtime (NBSP, "Rp" spacing).
export function formatRupiah(n: number): string {
  const digits = String(Math.abs(Math.trunc(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${n < 0 ? "-" : ""}Rp ${digits}`;
}

export function parseRupiah(input: string): number | null {
  const s = input.replace(/rp/i, "").replace(/[\s.]/g, "");
  return /^\d+$/.test(s) ? Number(s) : null;
}

/** Keypad sum: "20000+5.000-1000" → 24000. Dots are ignored, a trailing operator is dropped, never below 0. */
export function sumExpr(expr: string): number {
  const total = (expr.replace(/\./g, "").match(/[+-]?\d+/g) ?? []).reduce((s, n) => s + Number(n), 0);
  return Math.max(0, total);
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
