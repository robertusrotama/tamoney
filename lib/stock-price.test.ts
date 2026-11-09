import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchQuotes, parseChart } from "./stock-price";

// Shape of a real https://query1.finance.yahoo.com/v8/finance/chart/BBCA.JK?interval=1d&range=1d response (trimmed).
const chart = (price: number | null, time = 1794200397) => ({ chart: { result: [{ meta: { symbol: "BBCA.JK", regularMarketPrice: price, regularMarketTime: time } }], error: null } });
const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

afterEach(() => vi.unstubAllGlobals());

describe("parseChart", () => {
  it("reads the price (whole rupiah) and its time", () => {
    expect(parseChart(chart(5350))).toEqual({ price: 5350, at: new Date(1794200397 * 1000).toISOString() });
    expect(parseChart(chart(5350.4))?.price).toBe(5350);
  });
  it("gives null for anything unusable", () => {
    expect(parseChart({})).toBeNull();
    expect(parseChart(null)).toBeNull();
    expect(parseChart({ chart: { result: null, error: { code: "Not Found" } } })).toBeNull();
    expect(parseChart(chart(0))).toBeNull();
    expect(parseChart(chart(null))).toBeNull();
  });
});

describe("fetchQuotes", () => {
  it("returns only the codes that came back: one failing does not sink the others", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/BBCA.JK")) return ok(chart(5350));
      if (url.includes("/TLKM.JK")) throw new Error("network");
      return { ok: false, status: 404, json: async () => ({}) };
    });
    vi.stubGlobal("fetch", fetchMock);
    const q = await fetchQuotes(["BBCA", "TLKM", "XXXX"]);
    expect(Object.keys(q)).toEqual(["BBCA"]);
    expect(q.BBCA.price).toBe(5350);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
  it("never calls out for a malformed code", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchQuotes(["bbca", "B", "BBCA1", ""])).toEqual({});
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("asks for each code once, at most 20", async () => {
    const fetchMock = vi.fn(async () => ok(chart(100)));
    vi.stubGlobal("fetch", fetchMock);
    const codes = Array.from({ length: 25 }, (_, i) => `AAA${String.fromCharCode(65 + i)}`);
    await fetchQuotes([...codes, "AAAA"]);
    expect(fetchMock).toHaveBeenCalledTimes(20);
  });
});
