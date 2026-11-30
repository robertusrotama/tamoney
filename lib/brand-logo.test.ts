import { describe, expect, it } from "vitest";
import { isBrandLogoUrl } from "./brand-logo";
import { billSchema } from "./validation";

describe("isBrandLogoUrl", () => {
  it("accepts Iconify logos and simple-icons SVG URLs", () => {
    expect(isBrandLogoUrl("https://api.iconify.design/logos/netflix-icon.svg")).toBe(true);
    expect(isBrandLogoUrl("https://api.iconify.design/simple-icons/spotify.svg")).toBe(true);
  });

  it("rejects arbitrary sets, origins, or query strings", () => {
    expect(isBrandLogoUrl("https://api.iconify.design/mdi/home.svg")).toBe(false);
    expect(isBrandLogoUrl("https://evil.com/logos/netflix.svg")).toBe(false);
    expect(isBrandLogoUrl("https://api.iconify.design/logos/netflix.png")).toBe(false);
    expect(isBrandLogoUrl("https://api.iconify.design/logos/netflix.svg?x=1")).toBe(false);
  });
});

describe("billSchema visuals", () => {
  const base = {
    name: "Netflix",
    icon: "subscriptions",
    amount: "186000",
    category_id: "11111111-1111-4111-8111-111111111111",
    wallet_id: "22222222-2222-4222-8222-222222222222",
    cadence: "monthly",
    next_due: "2026-12-05",
    remind_days: "3",
  };

  it("accepts blank or valid logo_url and cover_url", () => {
    expect(billSchema.safeParse({ ...base, logo_url: "", cover_url: "" }).success).toBe(true);
    expect(
      billSchema.safeParse({
        ...base,
        logo_url: "https://api.iconify.design/logos/netflix-icon.svg",
        cover_url: "https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37",
      }).success,
    ).toBe(true);
  });

  it("rejects invalid logo_url or cover_url", () => {
    expect(billSchema.safeParse({ ...base, logo_url: "https://example.com/logo.svg" }).success).toBe(false);
    expect(billSchema.safeParse({ ...base, cover_url: "https://example.com/bg.jpg" }).success).toBe(false);
  });
});
