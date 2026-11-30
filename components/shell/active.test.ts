import { describe, expect, it } from "vitest";
import { addTarget, isActive, isFramed, NAV_ITEMS, subNavFor } from "./active";

describe("NAV_ITEMS", () => {
  it("is Riwayat, Rencana, Dompet, Investasi in that order", () => {
    expect(NAV_ITEMS.map((i) => i.href)).toEqual(["/", "/rencana", "/dompet", "/investasi"]);
  });
});

describe("isFramed", () => {
  it("is true for the two-column pages only", () => {
    expect(isFramed("/")).toBe(true);
    expect(isFramed("/dompet")).toBe(true);
    expect(isFramed("/rencana")).toBe(true);
    expect(isFramed("/investasi")).toBe(true);
    expect(isFramed("/pengaturan")).toBe(true);
    expect(isFramed("/budget/pos-1")).toBe(false);
    expect(isFramed("/analitik/kategori/abc")).toBe(false);
  });
});

describe("isActive", () => {
  it("lights Analitik on / and on its sub-pages", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/analitik/kategori/abc", "/")).toBe(true);
    expect(isActive("/rencana", "/")).toBe(false);
    expect(isActive("/dompet", "/")).toBe(false);
    expect(isActive("/pengaturan", "/")).toBe(false);
  });

  it("lights Rencana on /rencana and the budget pages", () => {
    expect(isActive("/rencana", "/rencana")).toBe(true);
    expect(isActive("/budget/pos-1", "/rencana")).toBe(true);
    expect(isActive("/", "/rencana")).toBe(false);
  });

  it("lights Dompet only on /dompet", () => {
    expect(isActive("/dompet", "/dompet")).toBe(true);
    expect(isActive("/rencana", "/dompet")).toBe(false);
  });

  it("lights Investasi only on /investasi", () => {
    expect(isActive("/investasi", "/investasi")).toBe(true);
    expect(isActive("/investasi", "/dompet")).toBe(false);
    expect(isActive("/dompet", "/investasi")).toBe(false);
  });
});

describe("addTarget", () => {
  it("presses Catat gaji on the Budget tab, which is also the default", () => {
    expect(addTarget("/rencana", "budget")).toBe("salary");
    expect(addTarget("/rencana", null)).toBe("salary");
    expect(addTarget("/rencana", "")).toBe("salary");
  });

  it("presses the goal/bill button on the other Rencana tabs", () => {
    expect(addTarget("/rencana", "goals")).toBe("plan");
    expect(addTarget("/rencana", "tagihan")).toBe("plan");
  });

  it("opens Catat everywhere else, including the budget pos pages (they have no add button)", () => {
    expect(addTarget("/budget/pos-1", null)).toBe("catat");
    expect(addTarget("/", null)).toBe("catat");
    expect(addTarget("/analitik", "goals")).toBe("catat");
  });

  it("presses Tambah on Dompet and on Investasi, whatever the tab", () => {
    expect(addTarget("/dompet", null)).toBe("wallet");
    expect(addTarget("/dompet", "loan")).toBe("wallet");
    expect(addTarget("/investasi", null)).toBe("wallet");
  });
});

describe("subNavFor", () => {
  it("returns Budget, Goals, Tagihan on /rencana with budget as default", () => {
    const def = subNavFor("/rencana", null);
    expect(def?.tabs.map((t) => t.value)).toEqual(["budget", "goals", "tagihan"]);
    expect(def?.active).toBe("budget");
    expect(subNavFor("/rencana", "goals")?.active).toBe("goals");
    expect(subNavFor("/rencana", "invalid")?.active).toBe("budget");
  });

  it("returns Saving, Credits, Other on /dompet with saving as default", () => {
    const def = subNavFor("/dompet", null);
    expect(def?.tabs.map((t) => t.value)).toEqual(["saving", "loan", "other"]);
    expect(def?.active).toBe("saving");
    expect(subNavFor("/dompet", "loan")?.active).toBe("loan");
    expect(subNavFor("/dompet", "unknown")?.active).toBe("saving");
  });

  it("returns Portofolio, Investasi, Insight on /investasi with portofolio as default", () => {
    const def = subNavFor("/investasi", null);
    expect(def?.tabs.map((t) => t.value)).toEqual(["portofolio", "investasi", "insight"]);
    expect(def?.active).toBe("portofolio");
    expect(subNavFor("/investasi", "insight")?.active).toBe("insight");
  });

  it("returns Riwayat and Dashboard on / with riwayat as default", () => {
    const def = subNavFor("/", null);
    expect(def?.tabs.map((t) => t.value)).toEqual(["riwayat", "dashboard"]);
    expect(def?.active).toBe("riwayat");
    expect(subNavFor("/", "dashboard")?.active).toBe("dashboard");
    expect(subNavFor("/", "invalid")?.active).toBe("riwayat");
  });

  it("returns null on pages without top sub-nav", () => {
    expect(subNavFor("/pengaturan", "akun")).toBeNull();
    expect(subNavFor("/budget/pos-1", null)).toBeNull();
    expect(subNavFor("/analitik/kategori/abc", null)).toBeNull();
  });
});
