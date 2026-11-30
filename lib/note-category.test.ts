import { describe, expect, it } from "vitest";
import { detectCategory } from "./note-category";
import type { Category } from "./types";

const c = (name: string, icon: string, subs: string[] = [], kind: "expense" | "income" = "expense"): Category => ({
  id: name,
  kind,
  name,
  icon,
  budget_group_id: null,
  subcategories: subs.map((s) => ({ id: s, name: s })),
});
const expense = [c("Makan & Minum", "restaurant"), c("Transportasi", "directions_car"), c("Belanja", "shopping_bag"), c("Tagihan & Utilitas", "bolt"), c("Hiburan", "movie"), c("Kesehatan", "medical_services")];
const income = [c("Gaji", "payments", [], "income"), c("Bonus", "redeem", [], "income"), c("Hasil Investasi", "trending_up", [], "income")];

describe("detectCategory", () => {
  it("maps everyday notes", () => {
    expect(detectCategory("Gojek ke kantor", expense, "expense")?.name).toBe("Transportasi");
    expect(detectCategory("sarapan", expense, "expense")?.name).toBe("Makan & Minum");
    expect(detectCategory("Bayar listrik PLN", expense, "expense")?.name).toBe("Tagihan & Utilitas");
    expect(detectCategory("Netflix bulan ini", expense, "expense")?.name).toBe("Hiburan");
    expect(detectCategory("beli obat di apotek", expense, "expense")?.name).toBe("Kesehatan");
    expect(detectCategory("Gaji November", income, "income")?.name).toBe("Gaji");
    expect(detectCategory("THR", income, "income")?.name).toBe("Bonus");
  });
  it("short words must be whole words", () => {
    expect(detectCategory("tasbih", expense, "expense")).toBeUndefined();
    expect(detectCategory("beli tas", expense, "expense")?.name).toBe("Belanja");
  });
  it("a user subcategory wins, and unknown notes match nothing", () => {
    expect(detectCategory("nasi padang", [c("Belanja", "shopping_bag", ["nasi padang"]), ...expense], "expense")?.name).toBe("Belanja");
    expect(detectCategory("xyz", expense, "expense")).toBeUndefined();
  });
});
