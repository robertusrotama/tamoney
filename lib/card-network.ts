export type CardNetwork = "visa" | "mastercard";

/** Network from the card number's BIN: 4 = Visa; 51–55 and 2221–2720 = Mastercard. Anything else shows no logo. */
export function cardNetwork(number: string): CardNetwork | null {
  const n = number.replace(/\D/g, "");
  if (n.startsWith("4")) return "visa";
  const two = Number(n.slice(0, 2));
  const four = Number(n.slice(0, 4));
  return (two >= 51 && two <= 55) || (four >= 2221 && four <= 2720) ? "mastercard" : null;
}
