import { describe, expect, it } from "vitest";
import { noteSuggestions } from "./note-suggestions";
import type { Category } from "./types";

const cat = (icon: string, kind: Category["kind"], subs: string[]): Category => ({
  id: icon,
  kind,
  name: icon,
  icon,
  budget_group_id: null,
  subcategories: subs.map((name) => ({ id: name, name })),
});
const food = cat("restaurant", "expense", ["Sarapan", "Kopi"]);
const salary = cat("payments", "income", ["Gaji bulanan"]);
const shop = cat("shopping_bag", "expense", ["Pakaian"]);
const other = cat("more_horiz", "expense", []);

describe("noteSuggestions", () => {
  it("defaults to the food category for expenses and the salary one for income", () => {
    expect(noteSuggestions(undefined, [food, shop], "expense")).toEqual(["Sarapan", "Kopi"]);
    expect(noteSuggestions(undefined, [salary], "income")).toEqual(["Gaji bulanan"]);
  });
  it("follows the picked category and is empty when it has none", () => {
    expect(noteSuggestions(shop, [food, shop], "expense")).toEqual(["Pakaian"]);
    expect(noteSuggestions(other, [food, other], "expense")).toEqual([]);
  });
});
