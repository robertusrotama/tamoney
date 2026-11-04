import { describe, expect, it } from "vitest";
import { press } from "./keypad";

describe("press", () => {
  it("appends digits without leading zeros", () => {
    expect(press("", "5")).toBe("5");
    expect(press("0", "7")).toBe("7");
    expect(press("12", "3")).toBe("123");
  });

  it("keeps one operator at a time and none at the start", () => {
    expect(press("", "+")).toBe("");
    expect(press("500", "×")).toBe("500×");
    expect(press("500×", "÷")).toBe("500÷");
    expect(press("500÷", "-")).toBe("500-");
  });

  it("clears everything with C and one key with ⌫", () => {
    expect(press("12+34", "C")).toBe("");
    expect(press("12+34", "⌫")).toBe("12+3");
  });

  it("adds three zeros only after a digit and within 12 digits", () => {
    expect(press("", "000")).toBe("");
    expect(press("0", "000")).toBe("0");
    expect(press("25", "000")).toBe("25000");
    expect(press("25+", "000")).toBe("25+");
    expect(press("1234567890", "000")).toBe("123456789000");
  });
});
