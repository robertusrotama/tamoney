import { describe, expect, it } from "vitest";
import { dailyTotals, heatLevel, monthBlocks } from "./heatmap";

describe("monthBlocks", () => {
  it("lists the last N months oldest first, ending with the current one", () => {
    const m = monthBlocks("2026-11-04", 3);
    expect(m.map((b) => b.month)).toEqual(["2026-09", "2026-10", "2026-11"]);
  });

  it("lays a month out as Monday-first weeks with blanks outside the month", () => {
    const [oct] = monthBlocks("2026-10-15", 1); // 1 Oct 2026 is a Thursday, 31 Oct a Saturday
    expect(oct.weeks).toHaveLength(5);
    expect(oct.weeks[0]).toEqual([null, null, null, "2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04"]);
    expect(oct.weeks[4]).toEqual(["2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30", "2026-10-31", null]);
  });

  it("keeps days after today in the grid so the current month stays whole", () => {
    const [nov] = monthBlocks("2026-11-04", 1);
    expect(nov.weeks.flat().filter(Boolean)).toHaveLength(30);
  });

  it("crosses a year boundary", () => {
    expect(monthBlocks("2027-01-10", 2).map((b) => b.month)).toEqual(["2026-12", "2027-01"]);
  });
});

describe("heatLevel", () => {
  it("is 0 for no spending and 4 for the busiest day", () => {
    expect(heatLevel(0, 100)).toBe(0);
    expect(heatLevel(100, 100)).toBe(4);
  });
  it("scales by square root so one huge day does not flatten the rest", () => {
    expect(heatLevel(25, 100)).toBe(2);
    expect(heatLevel(1, 100)).toBe(1);
  });
  it("is 0 when nothing was spent in the whole range", () => {
    expect(heatLevel(5, 0)).toBe(0);
  });
});

describe("dailyTotals", () => {
  it("sums by WIB day and kind, ignoring transfers", () => {
    const rows = [
      { occurred_at: "2026-11-03T10:00:00Z", kind: "expense", amount: 13000 },
      { occurred_at: "2026-11-03T12:00:00Z", kind: "expense", amount: 2000 },
      { occurred_at: "2026-11-03T20:00:00Z", kind: "income", amount: 500 }, // 04 Nov 03:00 WIB
      { occurred_at: "2026-11-03T09:00:00Z", kind: "transfer", amount: 99999 },
    ];
    expect(dailyTotals(rows)).toEqual({
      expense: { "2026-11-03": 15000 },
      income: { "2026-11-04": 500 },
    });
  });
});
