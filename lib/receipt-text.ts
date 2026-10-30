import type { Wallet } from "./types";

/** What a receipt / payment screenshot's text says (category is added by lib/categorize). */
export type ReceiptDraft = {
  kind: "expense" | "income" | "transfer";
  amount: number;
  date: string | null; // YYYY-MM-DD
  note: string;
  categoryId: string | null;
  walletId: string | null;
  toWalletId: string | null;
};

/** "Rp 1.250.000,00" / "33,000" / "Rp33000" → whole rupiah. */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/rp\.?|idr/gi, "").replace(/\s/g, "");
  s = s.replace(/[.,]\d{2}$/, ""); // sen
  s = s.replace(/[.,]/g, "");
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n < 1e12 ? n : null;
}

// Rupiah amounts: with thousand separators, or Rp-prefixed, or 4–9 plain digits (no long ids or phone numbers).
const MONEY = /(?:rp\.?\s*|idr\s*)?(?:\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|\d{4,9}(?:[.,]\d{2})?)(?!\d)/gi;
const RP_MONEY = /(?:rp\.?\s*|idr\s*)(?:\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,]\d{2})?/gi;
// With thousand separators only: menu prices, totals. No account numbers or codes.
const SEPARATED = /\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?(?!\d)/g;

// What the bill sums up to. The bottom-most of these wins (a restaurant bill: Subtotal → Service → Tax → Total).
const TOTAL_LABEL = /grand\s*total|sub\s?total|\btotal\b|\bnominal\b|\bjumlah\b|\bamount\b|nilai transaksi/;
// Weaker: "Bayar 300.000" is often the cash handed over, so only when there's no total at all.
const PAID_LABEL = /\b(dibayar|pembayaran|bayar)\b/;
// Lines that carry a number but never the amount paid.
const NOT_AMOUNT =
  /tunai|cash|kembali|change|diskon|discount|hemat|ppn|pajak|tax|service|servis|poin|point|saldo|biaya admin|admin fee|no\.? ref|referensi|total item|total qty|jumlah item/;

const amounts = (line: string | undefined) => (line?.match(MONEY) ?? []).map(parseAmount).filter((n): n is number => !!n);
const onlyMoney = (line: string | undefined) => !!line && /^(?:rp\.?\s*|idr\s*)?[\d.,]+$/i.test(line.trim()) && amounts(line).length > 0;

/** The amount for the label on line i: on that line, or alone on the next one (an app screenshot puts "Total"
 *  above its number). Not when a whole column of numbers follows: that's OCR reading a two-column bill
 *  column by column, and the next number belongs to the first menu item. */
function labelled(lines: string[], i: number): number | null {
  const same = amounts(lines[i]);
  if (same.length) return Math.max(...same);
  if (onlyMoney(lines[i + 1]) && !onlyMoney(lines[i + 2])) return Math.max(...amounts(lines[i + 1]));
  return null;
}

function bottomMost(lines: string[], label: RegExp): number | null {
  for (let i = lines.length - 1; i >= 0; i--) {
    const lower = lines[i].toLowerCase();
    if (!label.test(lower) || NOT_AMOUNT.test(lower)) continue;
    const n = labelled(lines, i);
    if (n) return n;
  }
  return null;
}

function findAmount(lines: string[]): number | null {
  const labelledTotal = bottomMost(lines, TOTAL_LABEL) ?? bottomMost(lines, PAID_LABEL);
  if (labelledTotal) return labelledTotal;

  // Bank / e-wallet screenshots: the one "Rp …" / "IDR …" figure.
  const rp = lines.flatMap((l) => (NOT_AMOUNT.test(l.toLowerCase()) ? [] : (l.match(RP_MONEY) ?? []))).map(parseAmount);
  const rpMax = Math.max(0, ...rp.filter((n): n is number => !!n));
  if (rpMax) return rpMax;

  // Bill read column by column: total + change = cash paid gives the total; else the largest figure.
  const nums = [...new Set(lines.flatMap((l) => (l.match(SEPARATED) ?? []).map(parseAmount)).filter((n): n is number => !!n))];
  const totals = nums.filter((t) => nums.some((cash) => cash > t && nums.includes(cash - t)));
  return totals.length ? Math.max(...totals) : nums.length ? Math.max(...nums) : null;
}

const MONTHS: Record<string, number> = {
  jan: 1,
  januari: 1,
  january: 1,
  feb: 2,
  februari: 2,
  february: 2,
  mar: 3,
  maret: 3,
  march: 3,
  apr: 4,
  april: 4,
  mei: 5,
  may: 5,
  jun: 6,
  juni: 6,
  june: 6,
  jul: 7,
  juli: 7,
  july: 7,
  agu: 8,
  agt: 8,
  ags: 8,
  agustus: 8,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  okt: 10,
  oktober: 10,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  des: 12,
  desember: 12,
  dec: 12,
  december: 12,
};

function findDate(text: string, today: string): string | null {
  const ok = (y: number, m: number, d: number) => {
    if (y < 100) y += 2000;
    const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const real = new Date(`${iso}T00:00:00Z`);
    return m >= 1 && m <= 12 && real.getUTCDate() === d && iso <= today && y >= 2000 ? iso : null;
  };
  for (const m of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    const r = ok(+m[1], +m[2], +m[3]);
    if (r) return r;
  }
  for (const m of text.matchAll(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/g)) {
    const r = ok(+m[3], +m[2], +m[1]); // Indonesian order: day/month/year
    if (r) return r;
  }
  for (const m of text.matchAll(/\b(\d{1,2})\s+([a-z]{3,9})\.?,?\s+(\d{4})\b/gi)) {
    const month = MONTHS[m[2].toLowerCase()];
    const r = month && ok(+m[3], month, +m[1]);
    if (r) return r;
  }
  return null;
}

// Banking / e-wallet apps by what their screenshots and receipts print. Key = what the wallet's name contains.
const BRANDS: [RegExp, string][] = [
  [/brimo|\bbri\b|bank rakyat/i, "bri"],
  [/m-bca|mybca|klikbca|\bbca\b/i, "bca"],
  [/livin|mandiri/i, "mandiri"],
  [/wondr|\bbni\b/i, "bni"],
  [/\bjago\b/i, "jago"],
  [/seabank/i, "seabank"],
  [/octo|\bcimb\b/i, "cimb"],
  [/gopay|gojek/i, "gopay"],
  [/\bovo\b/i, "ovo"],
  [/\bDANA\b/, "dana"], // case-sensitive: "dana" alone is just "funds"
  [/shopee\s?pay/i, "shopeepay"],
  [/linkaja/i, "linkaja"],
  [/\bblu\b|bca digital/i, "blu"],
];

/** Wallets named in the text, in order of first mention. */
function mentionedWallets(text: string, wallets: Wallet[]): string[] {
  const hits: { at: number; id: string }[] = [];
  const pick = (key: string) => wallets.filter((w) => w.name.toLowerCase().includes(key)).sort((a, b) => a.name.length - b.name.length)[0]; // "BRI" before "BRI Bisnis"
  for (const [re, key] of BRANDS) {
    const at = text.search(re);
    const w = at >= 0 && pick(key);
    if (w) hits.push({ at, id: w.id });
  }
  for (const w of wallets) {
    const at = w.name.length >= 3 ? text.toLowerCase().indexOf(w.name.toLowerCase()) : -1;
    if (at >= 0) hits.push({ at, id: w.id });
  }
  if (/\btunai\b|\bcash\b/i.test(text)) {
    const cash = wallets.find((w) => w.type === "cash");
    if (cash) hits.push({ at: Number.MAX_SAFE_INTEGER, id: cash.id }); // payment line on a till receipt: weakest signal
  }
  return [...new Set(hits.sort((a, b) => a.at - b.at).map((h) => h.id))];
}

const LABEL =
  /^(nama penerima|penerima|tujuan|kepada|ke|beneficiary name|beneficiary|recipient name|recipient|to|nama merchant|merchant name|merchant|toko|nama pengirim|pengirim|sender name|sender|dari|from)\b\s*:?\s*(.*)$/i;
const title = (s: string) => (s === s.toUpperCase() ? s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : s);

function findNote(lines: string[], kind: ReceiptDraft["kind"]): string {
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(LABEL);
    if (!m) continue;
    const value = (m[2] || lines[i + 1] || "").trim();
    if (!/[a-z]{3}/i.test(value) || value.match(MONEY)) continue;
    const name = title(value).slice(0, 50);
    const label = m[1].toLowerCase();
    if (/pengirim|sender|dari|from/.test(label)) return kind === "income" ? `Dari ${name}` : name;
    return /merchant|toko/.test(label) ? name : `Transfer ke ${name}`;
  }
  // a till receipt: the shop name heads it
  const head = lines.find((l) => /[a-z]{3}/i.test(l) && !/\d{3}/.test(l) && !BRANDS.some(([re]) => re.test(l)) && l.length <= 40);
  return head ? title(head.trim()) : "";
}

/** Reads the OCR text of a receipt or a transfer / payment screenshot. */
export function parseReceiptText(text: string, wallets: Wallet[], today: string): Omit<ReceiptDraft, "categoryId"> | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const amount = findAmount(lines);
  if (!amount) return null;

  const lower = text.toLowerCase();
  const seen = mentionedWallets(text, wallets);
  const incoming = /dana masuk|uang masuk|transfer masuk|terima dana|diterima dari|menerima dana|kamu menerima|anda menerima|incoming|received from/.test(
    lower,
  );
  const topUp = /top\s?up|isi saldo/.test(lower) && seen.length >= 2;
  const kind: ReceiptDraft["kind"] = incoming ? "income" : topUp ? "transfer" : "expense";

  return {
    kind,
    amount,
    date: findDate(text, today),
    note: findNote(lines, kind).slice(0, 200),
    walletId: seen[0] ?? null,
    toWalletId: kind === "transfer" ? (seen[1] ?? null) : null,
  };
}
