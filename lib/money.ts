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
