// Catatan chips per category, keyed by the category's icon so they survive a rename of the default categories.
const BY_ICON: Record<string, string[]> = {
  restaurant: ["Sarapan", "Makan siang", "Makan malam", "Kopi", "Jajan"],
  directions_car: ["Bensin", "Ojek online", "Parkir", "Tol"],
  shopping_bag: ["Belanja bulanan", "Sayur & buah", "Kebutuhan rumah", "Pakaian"],
  bolt: ["Listrik", "Air", "Internet", "Pulsa"],
  movie: ["Nonton", "Langganan streaming", "Game", "Liburan"],
  medical_services: ["Obat", "Dokter", "Vitamin"],
  payments: ["Gaji bulanan", "Lembur"],
  redeem: ["THR", "Bonus kinerja"],
  trending_up: ["Dividen", "Bunga deposito", "Reksa dana"],
};

/** With no category picked: food for expenses (the most common), salary for income. Picking one of these also sets that category. */
export const DEFAULT_ICON = { expense: "restaurant", income: "payments" } as const;

export const noteSuggestions = (icon: string | undefined, kind: "expense" | "income") => BY_ICON[icon ?? DEFAULT_ICON[kind]] ?? [];

/** Catatan chips for a transfer between your own wallets. */
export const TRANSFER_NOTES = ["Top up", "Transfer uang", "Tarik tunai", "Setor tunai", "Bayar utang"];
