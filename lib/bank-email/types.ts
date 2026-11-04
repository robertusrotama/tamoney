export type EmailInput = { sender: string; subject: string; body: string };

export type ParsedTx = {
  kind: "income" | "expense";
  amount: number;
  merchant: string;
  /** ISO with +07:00, or null when the email carries no time. */
  occurredAt: string | null;
  /** Bank name to match against the user's wallet names. */
  walletHint: string | null;
  maybeTransfer: boolean;
};

export type BankParser = { domains: string[]; parse(e: EmailInput): ParsedTx | null };
