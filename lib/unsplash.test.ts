import { describe, expect, it } from "vitest";
import { isUnsplashUrl } from "./unsplash";
import { goalSchema } from "./validation";

describe("isUnsplashUrl", () => {
  it("accepts images.unsplash.com HTTPS URLs", () => {
    expect(isUnsplashUrl("https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1080")).toBe(true);
  });

  it("rejects non-Unsplash or spoofed URLs", () => {
    expect(isUnsplashUrl("https://evil.com/photo.jpg")).toBe(false);
    expect(isUnsplashUrl("https://images.unsplash.com.evil.com/photo.jpg")).toBe(false);
    expect(isUnsplashUrl("http://images.unsplash.com/photo.jpg")).toBe(false);
    expect(isUnsplashUrl("javascript:alert(1)")).toBe(false);
  });
});

describe("goalSchema cover_url", () => {
  const base = {
    name: "Liburan Jepang",
    icon: "flight",
    target: "25000000",
    initial_amount: "",
    due_date: "2027-06-01",
    monthly_amount: "",
    wallet_id: "11111111-1111-4111-8111-111111111111",
    source_wallet_id: "",
  };

  it("accepts blank or valid Unsplash cover_url", () => {
    expect(goalSchema.safeParse({ ...base, cover_url: "" }).success).toBe(true);
    expect(goalSchema.safeParse({ ...base, cover_url: "https://images.unsplash.com/photo-123" }).success).toBe(true);
  });

  it("rejects arbitrary external cover_url", () => {
    expect(goalSchema.safeParse({ ...base, cover_url: "https://example.com/a.jpg" }).success).toBe(false);
  });
});
