import { describe, expect, it } from "vitest";
import { addTarget, isActive, isFramed, NAV_ITEMS } from "./active";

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
