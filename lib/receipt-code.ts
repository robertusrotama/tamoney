export type ReceiptMeta = { code: string; serial: string; stamp: string };
export type BarcodeBar = { x: number; w: number };

const WIB_PARTS = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic receipt code, serial, and WIB timestamp for a saved transaction. */
export function receiptMeta({
  kind,
  amount,
  date,
  now = new Date(),
}: {
  kind: string;
  amount: number;
  date?: string;
  now?: Date;
}): ReceiptMeta {
  const parts = Object.fromEntries(WIB_PARTS.formatToParts(now).map((p) => [p.type, p.value]));
  const dd = parts.day;
  const mm = parts.month;
  const yyyy = parts.year;
  const hh = parts.hour;
  const min = parts.minute;
  const stamp = `${dd}.${mm}.${yyyy} ${hh}:${min}`;
  const num = String(hash(`${kind}:${amount}:${date ?? ""}:${stamp}:${now.getSeconds()}`) % 10000).padStart(4, "0");
  return {
    code: `TM-${num}`,
    serial: `TM-${yyyy.slice(2)}${mm}${dd}-${hh}${min}-${num}`,
    stamp,
  };
}

/** Deterministic decorative barcode bars (start guard + data + stop guard) scaled to `width`. */
export function barcodeBars(serial: string, width = 220): BarcodeBar[] {
  const seed = serial || "TAMONEY";
  // Alternating [bar, gap, bar, gap, ...] module widths (1..3 units).
  const runs: number[] = [2, 1, 1, 2]; // start guard
  for (let i = 0; i < 24; i++) {
    const c = seed.charCodeAt(i % seed.length);
    const v = hash(`${seed}:${i}:${c}`);
    runs.push((v % 3) + 1, ((v >>> 3) % 2) + 1);
  }
  runs.push(2, 1, 1, 1, 2); // stop guard

  const total = runs.reduce((a, b) => a + b, 0);
  const unit = width / total;
  const bars: BarcodeBar[] = [];
  let cursor = 0;
  for (let i = 0; i < runs.length; i++) {
    const w = runs[i] * unit;
    if (i % 2 === 0) bars.push({ x: cursor, w });
    cursor += w;
  }
  return bars;
}
