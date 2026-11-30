import { homeTab } from "../../lib/home-tab";
import { planTab } from "../../lib/plan-tab";
import { investTab, walletTab } from "../../lib/wallet-groups";

// Plain module (no "use client", no "@/" alias) so the shell and the tests share it.
export const NAV_ITEMS = [
  { href: "/", label: "Riwayat", icon: "bar_chart" },
  { href: "/rencana", label: "Rencana", icon: "flag" },
  { href: "/dompet", label: "Dompet", icon: "account_balance_wallet" },
  { href: "/investasi", label: "Investasi", icon: "show_chart" },
] as const;

export type SubNavTab = { value: string; label: string };
export type SubNavConfig = { tabs: readonly SubNavTab[]; active: string };

const ANALITIK_TABS: readonly SubNavTab[] = [
  { value: "riwayat", label: "Riwayat" },
  { value: "dashboard", label: "Dashboard" },
];

const RENCANA_TABS: readonly SubNavTab[] = [
  { value: "budget", label: "Budget" },
  { value: "goals", label: "Goals" },
  { value: "tagihan", label: "Tagihan" },
];

const DOMPET_TABS: readonly SubNavTab[] = [
  { value: "saving", label: "Saving" },
  { value: "loan", label: "Credits" },
  { value: "other", label: "Other" },
];

const INVESTASI_TABS: readonly SubNavTab[] = [
  { value: "portofolio", label: "Portofolio" },
  { value: "investasi", label: "Investasi" },
  { value: "insight", label: "Insight" },
];

/** Top-center sub-menu pills for desktop: only routes with horizontal sub-tabs show them. */
export function subNavFor(path: string, tab: string | null): SubNavConfig | null {
  if (path === "/") return { tabs: ANALITIK_TABS, active: homeTab(tab) };
  if (path === "/rencana") return { tabs: RENCANA_TABS, active: planTab(tab) };
  if (path === "/dompet") return { tabs: DOMPET_TABS, active: walletTab(tab) };
  if (path === "/investasi") return { tabs: INVESTASI_TABS, active: investTab(tab) };
  return null;
}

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
