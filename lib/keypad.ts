export type PadKey = string; // "0"–"9", "000", "+", "-", "×", "÷", "C", "⌫"

const OPERATOR = /[+\-×÷]/;

/** Applies one key to the raw keypad text ("20000+5000"): no leading zeros, one operator at a time, 12 digits per number. */
export function press(expr: string, key: PadKey): string {
  if (key === "⌫") return expr.slice(0, -1);
  if (key === "C") return "";
  const last = expr.at(-1) ?? "";
  if (OPERATOR.test(key))
    return !expr
      ? expr
      : OPERATOR.test(last)
        ? expr.slice(0, -1) + key
        : expr + key;
  const current = expr.split(OPERATOR).at(-1) ?? "";
  if (key === "000") {
    if (!current || current === "0") return expr; // nothing to add zeros to
    return expr + "000".slice(0, Math.max(0, 12 - current.length));
  }
  if (current === "0") return expr.slice(0, -1) + key;
  return current.length >= 12 ? expr : expr + key;
}
