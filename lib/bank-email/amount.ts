const MAX = 1_000_000_000_000;

/** First Rp/IDR amount in the text: dot thousands, ",00" cents dropped, other cents rejected. */
export function amountFromText(s: string): number | null {
  // The lookaheads reject a partial match ("25,000" must not read as 25).
  const m = s.match(/(?:rp|idr)\.?\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(?!\d)(?![.,]\d)/i);
  if (!m) return null;
  if (m[2] && Number(m[2]) !== 0) return null;
  const n = Number(m[1].replace(/\./g, ""));
  return n >= 1 && n <= MAX ? n : null;
}
