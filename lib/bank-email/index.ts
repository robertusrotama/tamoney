import { bri } from "./bri";
import type { BankParser, EmailInput, ParsedTx } from "./types";

export type { BankParser, EmailInput, ParsedTx } from "./types";

/** One parser per bank, registered as their real sample emails arrive (plan Task 6). */
export const PARSERS: BankParser[] = [bri];

export function parseEmail(e: EmailInput): ParsedTx | null {
  const domain = e.sender.toLowerCase().split("@").pop()?.replace(/[>\s]/g, "") ?? "";
  const parser = PARSERS.find((p) => p.domains.some((d) => domain === d || domain.endsWith(`.${d}`)));
  return parser?.parse(e) ?? null;
}
