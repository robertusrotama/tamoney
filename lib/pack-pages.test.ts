import { describe, expect, it } from "vitest";
import { packPages } from "./pack-pages";

describe("packPages", () => {
  it("puts everything on one page when it fits", () => {
    expect(packPages([100, 150, 150], 500, 20)).toEqual([[0, 1, 2]]);
  });
  it("starts a new page for the section that crosses the limit", () => {
    // 100 + 20 + 150 = 270 fits in 300; the next 150 would make 440
    expect(packPages([100, 150, 150], 300, 20)).toEqual([[0, 1], [2]]);
  });
  it("counts the gap: exactly full is allowed, one pixel more is not", () => {
    expect(packPages([100, 100], 220, 20)).toEqual([[0, 1]]);
    expect(packPages([100, 100], 219, 20)).toEqual([[0], [1]]);
  });
  it("gives a section taller than a page a page of its own", () => {
    expect(packPages([50, 400, 50], 300, 20)).toEqual([[0], [1], [2]]);
  });
  it("packs a phone-sized card into three pages", () => {
    // headline, ringkasan, kategori, rekap in a ~242px room
    expect(packPages([126, 152, 154, 52], 242, 20)).toEqual([[0], [1], [2, 3]]);
  });
  it("keeps an `alone` section on its own page, before and after", () => {
    expect(packPages([50, 50, 50, 50], 500, 20, [false, false, true, false])).toEqual([[0, 1], [2], [3]]);
    expect(packPages([50, 50], 500, 20, [true, true])).toEqual([[0], [1]]);
  });
  it("has no pages without sections", () => {
    expect(packPages([], 300, 20)).toEqual([]);
  });
});
