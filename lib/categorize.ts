import type { Category } from "./types";

// Words that say nothing about what was bought.
const STOP = new Set(
  "yang dan atau di ke dari untuk dengan pada ini itu rp idr total subtotal tunai cash kembali kembalian bayar pembayaran transaksi berhasil sukses tanggal waktu jam ref no nomor kode qty harga diskon ppn pajak terima kasih thank you the and for".split(
    " ",
  ),
);

export const tokens = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .split(" ")
    .filter((w) => w.length >= 3 && !STOP.has(w));

export type Model = { docs: Map<string, number>; words: Map<string, Map<string, number>>; totals: Map<string, number>; vocab: Set<string>; n: number };

/** Multinomial Naive Bayes over note words → category, learned from the user's own history. */
export function train(examples: { text: string; categoryId: string }[]): Model {
  const m: Model = { docs: new Map(), words: new Map(), totals: new Map(), vocab: new Set(), n: 0 };
  for (const { text, categoryId: c } of examples) {
    const ws = tokens(text);
    if (!ws.length) continue;
    m.n++;
    m.docs.set(c, (m.docs.get(c) ?? 0) + 1);
    const counts = m.words.get(c) ?? new Map<string, number>();
    for (const w of ws) {
      counts.set(w, (counts.get(w) ?? 0) + 1);
      m.vocab.add(w);
    }
    m.words.set(c, counts);
    m.totals.set(c, (m.totals.get(c) ?? 0) + ws.length);
  }
  return m;
}

/** Most likely category among `allowed`, or null when no word of `text` was ever seen or it's a coin toss. */
export function predict(m: Model, text: string, allowed: Set<string>): string | null {
  const ws = tokens(text).filter((w) => m.vocab.has(w));
  if (!ws.length) return null;
  const V = m.vocab.size;
  const scores = [...m.docs.entries()]
    .filter(([c]) => allowed.has(c))
    .map(([c, docs]) => {
      const counts = m.words.get(c)!;
      const total = m.totals.get(c)!;
      let s = Math.log(docs / m.n);
      for (const w of ws) s += Math.log(((counts.get(w) ?? 0) + 1) / (total + V));
      return { c, s };
    })
    .sort((a, b) => b.s - a.s);
  if (!scores.length) return null;
  // softmax share of the winner: below 50% the history doesn't really decide
  const sum = scores.reduce((acc, x) => acc + Math.exp(x.s - scores[0].s), 0);
  return 1 / sum >= 0.5 ? scores[0].c : null;
}

// Cold start (little or no history): well-known Indonesian merchants and words → default category names.
const KEYWORDS: [RegExp, string[]][] = [
  [/indomaret|alfamart|alfamidi|superindo|hypermart|transmart|lottemart|giant|ranch market|sayur|groceries|grocery/, ["Groceries", "Belanja"]],
  [
    /makan|resto|restoran|warung|kopi|coffee|cafe|bakso|sate|mcd|mcdonald|kfc|starbucks|janji jiwa|kenangan|gofood|grabfood|shopeefood|pizza|burger|ayam|mie|nasi|martabak|boba/,
    ["Makan & Minum", "Makanan"],
  ],
  [/grab|gojek|gocar|goride|bluebird|taksi|taxi|bensin|pertamina|shell|spbu|parkir|\btol\b|krl|mrt|lrt|transjakarta|kereta/, ["Transportasi"]],
  [/netflix|spotify|youtube|disney|icloud|google one|apple com|chatgpt|langganan/, ["Langganan", "Hiburan"]],
  [/\bpln\b|listrik|pdam|indihome|wifi|internet|telkomsel|pulsa|paket data|indosat|bpjs|tagihan/, ["Tagihan & Utilitas", "Langganan"]],
  [/apotek|apotik|kimia farma|guardian|watsons|klinik|dokter|rumah sakit|halodoc|obat/, ["Kesehatan"]],
  [/tokopedia|shopee|lazada|blibli|zalora|uniqlo|ace hardware|ikea|miniso/, ["Belanja"]],
  [/bioskop|\bcgv\b|\bxxi\b|cinema|steam|playstation|tiket konser/, ["Hiburan"]],
  [/\bkost?\b|sewa|kontrakan/, ["Kost & Rumah", "Rumah & Kost"]],
];

export function keywordCategory(text: string, categories: Category[]): string | null {
  const lower = text.toLowerCase();
  for (const [re, names] of KEYWORDS) {
    if (!re.test(lower)) continue;
    for (const name of names) {
      const hit = categories.find((c) => c.kind === "expense" && c.name.toLowerCase() === name.toLowerCase());
      if (hit) return hit.id;
    }
  }
  return null;
}
