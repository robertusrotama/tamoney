import { describe, expect, it } from "vitest";
import { noteSuggestions } from "./note-suggestions";

describe("noteSuggestions", () => {
  it("defaults to food for expenses and salary for income", () => {
    expect(noteSuggestions(undefined, "expense")).toContain("Sarapan");
    expect(noteSuggestions(undefined, "income")).toContain("Gaji bulanan");
  });
  it("follows the picked category and is empty for unknown ones", () => {
    expect(noteSuggestions("shopping_bag", "expense")).toContain("Belanja bulanan");
    expect(noteSuggestions("more_horiz", "expense")).toEqual([]);
  });
});
