import { describe, expect, it } from "vitest";
import { supportsRefraction } from "./glass-support";

const ok = { cssSupports: () => true, chromium: true, reducedTransparency: false };

describe("supportsRefraction", () => {
  it("is on for a Chromium browser that takes url() in backdrop-filter", () => {
    expect(supportsRefraction(ok)).toBe(true);
  });

  it("is off outside Chromium (Safari, Chrome on iOS, Firefox) even when the property parses", () => {
    expect(supportsRefraction({ ...ok, chromium: false })).toBe(false);
  });

  it("is off when the user asked for reduced transparency", () => {
    expect(supportsRefraction({ ...ok, reducedTransparency: true })).toBe(false);
  });

  it("is off when backdrop-filter url() is not supported, and asks exactly that", () => {
    const asked: [string, string][] = [];
    const env = { ...ok, cssSupports: (p: string, v: string) => (asked.push([p, v]), false) };
    expect(supportsRefraction(env)).toBe(false);
    expect(asked).toEqual([["backdrop-filter", "url(#a)"]]);
  });
});
