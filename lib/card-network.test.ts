import { describe, expect, it } from "vitest";
import { cardNetwork } from "./card-network";

describe("cardNetwork", () => {
  it("knows Visa and both Mastercard ranges", () => {
    expect(cardNetwork("4383 0291 2000 0000")).toBe("visa");
    expect(cardNetwork("5105105105105100")).toBe("mastercard");
    expect(cardNetwork("2221000000000009")).toBe("mastercard");
    expect(cardNetwork("2720999999999999")).toBe("mastercard");
  });
  it("shows nothing for other networks or junk", () => {
    expect(cardNetwork("3782 8224 6310 005")).toBeNull();
    expect(cardNetwork("2721000000000000")).toBeNull();
    expect(cardNetwork("")).toBeNull();
  });
});
