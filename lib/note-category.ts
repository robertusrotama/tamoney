import type { Category } from "./types";

type Rule = { icon: string; name: RegExp; words: string[] };

// What people usually type in a money note, by the (default) category it belongs to. Matched by icon first (the default
// categories keep theirs), then by name, so a renamed or recreated category still works.
const EXPENSE: Rule[] = [
  {
    icon: "restaurant",
    name: /makan|food|kuliner|minum/i,
    words: [
      "makan", "sarapan", "lunch", "dinner", "brunch", "kopi", "ngopi", "coffee", "starbucks", "kopken", "kenangan", "janji jiwa", "fore", "boba", "es teh", "minum",
      "jajan", "snack", "cemilan", "warteg", "nasi", "mie", "bakso", "ayam", "geprek", "sate", "soto", "pizza", "burger", "mcd", "mcdonald", "kfc", "hokben", "richeese",
      "gofood", "grabfood", "shopeefood", "resto", "restoran", "cafe", "kafe", "bakery", "roti", "martabak", "seblak", "dimsum", "sushi", "kebab", "gado", "pecel", "padang",
      "katsu", "ramen", "gelato", "es krim", "dessert", "jus", "susu", "galon", "catering", "traktir", "chatime", "xing fu tang", "mixue", "indomie",
    ],
  },
  {
    icon: "directions_car",
    name: /transport|kendaraan|bensin|mobil|motor/i,
    words: [
      "gojek", "gocar", "goride", "grab", "grabcar", "grabbike", "maxim", "indriver", "ojek", "ojol", "taksi", "taxi", "bluebird", "bensin", "pertamax", "pertalite", "solar",
      "spbu", "bbm", "parkir", "tol", "etoll", "e-toll", "flazz", "krl", "mrt", "lrt", "transjakarta", "busway", "kereta", "tiket kereta", "pesawat", "tiket pesawat", "garuda",
      "lion air", "servis motor", "servis mobil", "ganti oli", "oli", "bengkel", "cuci mobil", "stnk", "pajak kendaraan", "pajak motor", "pajak mobil", "angkot", "bus", "travel",
    ],
  },
  {
    icon: "shopping_bag",
    name: /belanja|shop/i,
    words: [
      "belanja", "shopee", "tokopedia", "tokped", "lazada", "tiktok shop", "blibli", "zalora", "indomaret", "alfamart", "alfamidi", "supermarket", "hypermart", "superindo",
      "transmart", "baju", "kaos", "celana", "sepatu", "tas", "skincare", "kosmetik", "sabun", "shampo", "ongkir", "olshop", "uniqlo", "ikea", "ace hardware", "miniso", "kado",
      "hadiah", "jaket", "sandal", "parfum", "makeup", "popok", "sembako", "pasar",
    ],
  },
  {
    icon: "bolt",
    name: /tagihan|utilitas|bill/i,
    words: [
      "listrik", "pln", "token", "pdam", "air bulanan", "internet", "wifi", "indihome", "biznet", "myrepublic", "pulsa", "paket data", "kuota", "telkomsel", "indosat", "smartfren",
      "bpjs", "cicilan", "kredit", "kpr", "asuransi", "pajak", "pbb", "kos", "kost", "sewa", "kontrakan", "elpiji", "iuran", "ipl", "angsuran", "paylater", "spaylater", "admin bank",
      "biaya admin", "zakat", "sedekah", "donasi", "infaq",
    ],
  },
  {
    icon: "movie",
    name: /hibur|entertain|fun/i,
    words: [
      "netflix", "spotify", "youtube", "disney", "hbo", "vidio", "bioskop", "cgv", "xxi", "nonton", "konser", "game", "steam", "playstation", "psn", "top up game", "topup", "mobile legends",
      "valorant", "karaoke", "liburan", "wisata", "tiket masuk", "hotel", "staycation", "villa", "icloud", "langganan", "subscription", "main",
    ],
  },
  {
    icon: "medical_services",
    name: /sehat|health|medis/i,
    words: [
      "dokter", "rs", "rumah sakit", "klinik", "apotek", "obat", "vitamin", "kimia farma", "halodoc", "dentist", "dokter gigi", "gigi", "lab", "cek kesehatan", "rawat", "optik", "kacamata",
      "gym", "fitness", "skin clinic", "facial", "medical", "terapi", "periksa", "imunisasi", "vaksin",
    ],
  },
];

const INCOME: Rule[] = [
  { icon: "payments", name: /gaji|salary/i, words: ["gaji", "salary", "upah", "payroll", "honor", "gajian", "fee", "freelance", "proyek"] },
  { icon: "redeem", name: /bonus/i, words: ["bonus", "thr", "tunjangan", "cashback", "hadiah", "reward", "komisi", "insentif", "angpao", "ang pao"] },
  { icon: "trending_up", name: /investasi|invest/i, words: ["dividen", "bunga", "deposito", "saham", "reksadana", "profit", "keuntungan", "capital gain", "kupon", "sbn", "crypto", "kripto", "emas"] },
];

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// 3 letters or fewer must be a whole word ("tas", "rs", "tol"); longer ones may continue ("makanan", "gojekan").
const hit = (note: string, w: string) => new RegExp(w.length <= 3 ? `(^|[^a-z0-9])${esc(w)}($|[^a-z0-9])` : `(^|[^a-z0-9])${esc(w)}`).test(note);

/**
 * The category a note points at ("gojek" -> Transportasi, "sarapan" -> Makan & Minum), or undefined.
 * A subcategory name the user set up wins; then the keyword lists, the longest match first.
 */
export function detectCategory(note: string, options: Category[], kind: "expense" | "income"): Category | undefined {
  const text = note.toLowerCase().trim();
  if (text.length < 2) return undefined;

  const bySub = options.find((c) => c.subcategories.some((s) => s.name.length >= 3 && hit(text, s.name.toLowerCase())));
  if (bySub) return bySub;

  let best: { cat: Category; len: number } | undefined;
  for (const r of kind === "income" ? INCOME : EXPENSE) {
    const cat = options.find((c) => c.icon === r.icon) ?? options.find((c) => r.name.test(c.name));
    if (!cat) continue;
    for (const w of r.words) if (w.length > (best?.len ?? 0) && hit(text, w)) best = { cat, len: w.length };
  }
  return best?.cat;
}
