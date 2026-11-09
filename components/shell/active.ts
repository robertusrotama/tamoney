import { planTab } from "../../lib/plan-tab";

// Plain module (no "use client", no "@/" alias) so the shell and the tests share it.
export const NAV_ITEMS = [
  { href: "/", label: "Riwayat", icon: "bar_chart" },
  { href: "/rencana", label: "Rencana", icon: "flag" },
  { href: "/dompet", label: "Dompet", icon: "account_balance_wallet" },
  { href: "/investasi", label: "Investasi", icon: "show_chart" },
] as const;

const underPlan = (path: string) => path.startsWith("/rencana") || path.startsWith("/budget");

/** Pages that share the layout's two-column frame: nav + profile stay in the left column, the page only brings its own containers. */
export const isFramed = (path: string) => path === "/" || path.startsWith("/dompet") || path.startsWith("/investasi") || path === "/rencana" || path === "/pengaturan";

/** Riwayat (Analitik) owns / and /analitik/*; Rencana owns /rencana and the budget pages. */
export function isActive(path: string, href: string): boolean {
  if (href === "/") return path === "/" || path.startsWith("/analitik");
  if (href === "/rencana") return underPlan(path);
  return path.startsWith(href);
}

/** What the + button does: open Catat, or press the page's own add button (Catat gaji on Budget, goal/bill otherwise, Tambah on Dompet). */
export function addTarget(path: string, tab: string | null): "catat" | "salary" | "plan" | "wallet" {
  if (path.startsWith("/dompet") || path.startsWith("/investasi")) return "wallet";
  if (!path.startsWith("/rencana")) return "catat"; // the budget pos pages have no add button to press
  return planTab(tab) === "budget" ? "salary" : "plan";
}
