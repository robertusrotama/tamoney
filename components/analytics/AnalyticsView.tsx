"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DashboardView, type DashboardPlan } from "@/components/dashboard/DashboardView";
import { useLocale, useT } from "@/components/I18n";
import { Pagination } from "@/components/ui/Pagination";
import { useMedia } from "@/components/ui/useMedia";
import { CatatButton, CatatFlip } from "@/components/shell/QuickAdd";
import { TxActions } from "@/components/transactions/TxActions";
import { TxCard, useOpenRow } from "@/components/transactions/TxCard";
import { Button } from "@/components/ui/Button";
import { Dialog, useDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { Bone, ListBones } from "@/components/ui/Skeleton";
import { groupTxs, sortTxs, type Dir, type SortBy } from "@/lib/drilldown";
import type { ActivityRow } from "@/lib/dashboard";
import type { DailyTotals } from "@/lib/heatmap";
import { homeTab, type HomeTab } from "@/lib/home-tab";
import { buildWrapped } from "@/lib/wrapped";
import { formatRupiah } from "@/lib/money";
import { filterRows, periodParams, type Period } from "@/lib/period";
import type { TxWithCategory } from "@/lib/queries";
import { categoryBreakdown, monthTotals, pctChange } from "@/lib/reports";
import { investmentInsight } from "@/lib/portfolio";
import type { Category, Holding, Wallet } from "@/lib/types";
import { CategoryPanel } from "./CategoryPanel";
import { Delta } from "./Delta";
import { Heatmap } from "./Heatmap";
import { ForYouCard, type ForYouSection } from "./ForYouCard";
import { investasiSections } from "./ForYouInvestasi";
import { rekapSections } from "./ForYouRekap";
import { MultiSelect, SearchField, SingleSelect } from "./Filters";
import { usePeriodPending } from "./Period";
import { csv, useUrlState } from "./useUrlState";

export { Delta };

export type FilterInit = { q: string; kategori: string; dompet: string; jenis: string; urut: string; arah: string };

const KIND_OPTIONS = [
  { value: "all", label: "Semua" },
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan" },
  { value: "transfer", label: "Transfer" },
];
// [sort field, direction, label]: "field:direction" is the value the Urutkan menu hands back
const SORTS = [
  ["tanggal", "desc", "Terbaru"],
  ["tanggal", "asc", "Terlama"],
  ["nominal", "desc", "Terbesar"],
  ["nominal", "asc", "Terkecil"],
  ["nama", "asc", "Nama A–Z"],
  ["nama", "desc", "Nama Z–A"],
] as const;
const PAGE = 60; // mobile: rows per "show more"
const PER_PAGE = 20; // desktop: rows per page

export const dayHeader = (d: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/**
 * Filter bar shared by Analitik and the category deep dive. Plain: search + period, then Kategori / Dompet / Jenis pills.
 * `chip` (inside the Riwayat card): one wrapping row — search, Jenis as text, then Kategori, Dompet and Urutkan as icon menus.
 */
export function FilterBar({
  f,
  set,
  categories,
  wallets,
  show = { categories: true, kind: true },
  date,
  dateCompact,
  chip,
  sort,
}: {
  f: FilterInit;
  set: (p: Partial<FilterInit>) => void;
  /** The period picker, shown right beside the search field. */
  date?: ReactNode;
  /** Icon-only period picker that joins the filter pills on phones (the full bar shows from sm up). */
  dateCompact?: ReactNode;
  categories: Category[];
  wallets: Wallet[];
  show?: { categories?: boolean; kind?: boolean };
  /** one wrapping row of small grey chips, for use inside a card */
  chip?: boolean;
  /** the Urutkan menu (chip mode only) */
  sort?: { by: SortBy; dir: Dir };
}) {
  const t = useT();
  const active = !!(f.q || f.kategori || f.dompet || (f.jenis && f.jenis !== "all"));
  const kategori = show.categories && (
    <MultiSelect
      chip={chip}
      icon={chip ? "category" : undefined}
      label={t("Kategori")}
      selected={csv(f.kategori)}
      onChange={(v) => set({ kategori: v.join(",") })}
      options={categories.map((c) => ({ value: c.id, label: c.name, icon: c.icon, group: c.kind === "expense" ? t("Pengeluaran") : t("Pemasukan") }))}
    />
  );
  const dompet = (
    <MultiSelect
      chip={chip}
      icon={chip ? "wallet" : undefined}
      label={t("Dompet")}
      selected={csv(f.dompet)}
      onChange={(v) => set({ dompet: v.join(",") })}
      options={wallets.map((w) => ({ value: w.id, label: w.name, hint: w.archived_at ? t("Arsip") : undefined }))}
    />
  );
  const jenis = show.kind && (
    <SingleSelect
      chip={chip}
      label={t("Jenis")}
      value={f.jenis || "all"}
      defaultValue="all"
      onChange={(jenis) => set({ jenis })}
      options={KIND_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))}
    />
  );
  const reset = (
    <AnimatePresence>
      {active && (
        <motion.span key="reset" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
          <Button variant="ghost" size="sm" className={chip ? "h-10" : "h-9"} onClick={() => set({ q: "", kategori: "", dompet: "", jenis: "" })}>
            <Icon name="close" className="text-[16px]" /> {t("Reset")}
          </Button>
        </motion.span>
      )}
    </AnimatePresence>
  );

  if (chip)
    return (
      <div className="flex flex-wrap items-center gap-2 px-2">
        <div className="min-w-40 flex-1">
          <SearchField chip value={f.q} onChange={(q) => set({ q })} />
        </div>
        {jenis}
        {kategori}
        {dompet}
        {sort && (
          <SingleSelect
            chip
            icon="sort"
            label={t("Urutkan")}
            value={`${sort.by}:${sort.dir}`}
            defaultValue="tanggal:desc"
            onChange={(v) => set({ urut: v.split(":")[0], arah: v.split(":")[1] })}
            options={SORTS.map(([by, dir, label]) => ({ value: `${by}:${dir}`, label: t(label) }))}
          />
        )}
        {reset}
      </div>
    );

  return (
    <div className="space-y-2.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <SearchField value={f.q} onChange={(q) => set({ q })} />
        </div>
        {date && <div className={`shrink-0 ${dateCompact ? "hidden sm:block" : ""}`}>{date}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {dateCompact && <div className="sm:hidden">{dateCompact}</div>}
        {kategori}
        {dompet}
        {jenis}
        {reset}
      </div>
    </div>
  );
}

/**
 * Analitik body. The server hands over one period's rows (plus the previous period's for comparison);
 * everything else — search, filters, sort, totals, donut — is computed here, so it's instant.
 */
export function AnalyticsView({
  rows,
  prevRows,
  wallets,
  categories,
  period,
  today,
  heat,
  activity,
  initial,
  approval,
  holdings,
  plan,
}: {
  rows: TxWithCategory[];
  prevRows: TxWithCategory[];
  wallets: Wallet[];
  categories: Category[];
  period: Period;
  today: string;
  /** Per-day totals over the last year, for the heatmap. */
  heat: DailyTotals;
  /** Raw 12-month activity rows for the Dashboard monthly cashflow trend. */
  activity: ActivityRow[];
  initial: FilterInit;
  /** stock positions, for the investing pages of For You and Dashboard net worth */
  holdings: Holding[];
  /** Cached planning state (budget, bills, goals, owed) for Dashboard */
  plan: DashboardPlan;
  /** pending bank notifications (server-rendered); nothing when there are none */
  approval: ReactNode;
}) {
  const pending = usePeriodPending();
  const cat = useDialog();
  const t = useT();
  const locale = useLocale();
  const tab = homeTab(useSearchParams().get("tab"));
  const setTab = (v: HomeTab) => {
    const sp = new URLSearchParams(window.location.search);
    sp.set("tab", v);
    window.history.replaceState(null, "", `${window.location.pathname}?${sp}`);
  };
  const [f, set] = useUrlState(initial);
  const [limit, setLimit] = useState(PAGE);
  const [page, setPage] = useState(1);
  const mobile = useMedia("(max-width: 767px)");
  const listTop = useRef<HTMLElement>(null);
  const listScroll = useRef<HTMLDivElement>(null);
  // Any filter, sort or period change starts the list over (adjusted during render, no effect needed).
  const resetKey = JSON.stringify([f, period.start, period.end]);
  const [seenKey, setSeenKey] = useState(resetKey);
  if (resetKey !== seenKey) {
    setSeenKey(resetKey);
    setPage(1);
    setLimit(PAGE);
  }
  const filter = { q: f.q, categories: csv(f.kategori), wallets: csv(f.dompet), kind: f.jenis };
  const cur = filterRows(rows, filter);
  const prev = filterRows(prevRows, filter);
  const now = monthTotals(cur);
  const before = monthTotals(prev);
  const breakdown = categoryBreakdown(cur, prev);
  const by = (f.urut || "tanggal") as SortBy;
  const dir = (f.arah || "desc") as Dir;
  const sorted = sortTxs(cur, by, dir);
  const pages = Math.ceil(sorted.length / PER_PAGE);
  const shownPage = Math.min(page, Math.max(1, pages));
  const visible = mobile ? sorted.slice(0, limit) : sorted.slice((shownPage - 1) * PER_PAGE, shownPage * PER_PAGE);
  const groups = groupTxs(visible, by === "tanggal" ? "hari" : "semua", dir);
  // per-day in/out over every row of the period (not only the visible page), transfers left out
  const dayTotals = new Map<string, { inc: number; exp: number }>();
  if (by === "tanggal")
    for (const g of groupTxs(sorted, "hari", dir)) {
      const { income, expense } = monthTotals(g.items);
      dayTotals.set(g.key, { inc: income, exp: expense });
    }
  const goPage = (p: number) => {
    setPage(p);
    listTop.current?.scrollIntoView({ block: "start", behavior: "smooth" }); // phones: the page scrolls
  };
  // Desktop: the list scrolls inside its card; a new page, filter or period starts it from the top.
  useEffect(() => {
    listScroll.current?.scrollTo({ top: 0 }); // not returned: an effect's return value is its cleanup
  }, [resetKey, page]);
  const names = new Map(wallets.map((w) => [w.id, w.name]));
  const walletName = (id: string) => names.get(id) ?? "—";
  const periodQs = new URLSearchParams(periodParams(period, 0)).toString();
  const row = useOpenRow();

  const change = pctChange(now.expense, before.expense);
  const pct = change === null ? 0 : Math.round(Math.abs(change) * 100);
  const prevName =
    period.kind === "bulan"
      ? new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(new Date(`${period.prev.start}T00:00:00Z`))
      : t("periode sebelumnya");
  const spent = formatRupiah(now.expense);
  const thisMonth = period.kind === "bulan" && period.start.startsWith(today.slice(0, 7));
  const line = "flex items-center justify-between border-t border-outline py-3 text-[14px] last:border-b";
  // The rekap pages follow the picked period too; a running period averages over the days so far.
  const last = period.end < today ? period.end : today;
  const rekap = buildWrapped(
    period.start.slice(0, 7),
    cur,
    prev,
    Math.max(1, Math.round((Date.parse(`${last}T00:00:00Z`) - Date.parse(`${period.start}T00:00:00Z`)) / 86_400_000) + 1),
  );

  // Pages of the For You card: this period's summary (packed as many to a page as fit), then its rekap, a page each.
  const sections: ForYouSection[] = pending
    ? [
        {
          key: "loading",
          node: (
            <div className="space-y-6">
              <Bone className="h-[68px] rounded-[12px]" />
              <Bone className="h-[132px] rounded-[12px]" />
            </div>
          ),
        },
      ]
    : [
        {
          key: "headline",
          node: (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3 text-[13px]">
                {/* the period is picked on the heatmap, so here it is only a label */}
                <span className="text-[14px] font-medium">{period.label}</span>
                <span className="text-on-surface-variant">{t("vs {x}", { x: prevName })}</span>
              </div>
              <p className="font-display text-[26px] leading-[1.2] tabular-nums md:text-[31px] md:leading-[1.18]">
                {thisMonth
                  ? t("Bulan ini pengeluaranmu {amount}", { amount: spent })
                  : t("Pengeluaranmu di {label}: {amount}", { label: period.label, amount: spent })}
                {pct > 0 && (
                  <>
                    ,{" "}
                    <span className={change! < 0 ? "text-positive" : "text-negative"}>
                      {change! < 0 ? t("turun {pct}%", { pct }) : t("naik {pct}%", { pct })}
                    </span>{" "}
                    {t("dari {x}", { x: prevName })}
                  </>
                )}
                .
              </p>
            </div>
          ),
        },
        {
          key: "ringkasan",
          node: (
            <div>
              <p className="mb-2 text-[13px] text-on-surface-variant">{t("Ringkasan")}</p>
              <p className={line}>
                <span className="text-on-surface-variant">{t("Pemasukan")}</span>
                <Money value={now.income} className="font-medium text-positive" />
              </p>
              <p className={line}>
                <span className="text-on-surface-variant">{t("Pengeluaran")}</span>
                <Money value={now.expense} className="font-medium" />
              </p>
              <p className={line}>
                <span className="text-on-surface-variant">{t("Sisa")}</span>
                <Money value={now.income - now.expense} className="font-medium" />
              </p>
            </div>
          ),
        },
        ...(breakdown.length > 0
          ? [
              {
                key: "kategori",
                node: (
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-[13px] text-on-surface-variant">{t("Kategori terbesar")}</p>
                      <button
                        type="button"
                        onClick={cat.show}
                        className="-my-1 rounded-full px-2 py-0.5 text-[13px] font-medium text-primary hover:bg-primary-container"
                      >
                        {t("Lihat semua")}
                      </button>
                    </div>
                    {breakdown.slice(0, 3).map((c) => (
                      <Link key={c.categoryId} href={`/analitik/kategori/${c.categoryId}?${periodQs}`} className={`${line} hover:bg-inset`}>
                        <span className="flex items-baseline gap-2">
                          <span className="font-medium">{c.name}</span>
                          <span className="text-[13px] text-on-surface-variant tabular-nums">{Math.round(c.share * 100)}%</span>
                        </span>
                        <Money value={c.amount} className="font-medium" />
                      </Link>
                    ))}
                  </div>
                ),
              },
            ]
          : []),
        ...rekapSections(rekap, t, locale, { cur: period.label, prev: prevName }),
        ...investasiSections(investmentInsight(wallets, holdings), t),
      ];

  const homeTabs: { value: HomeTab; label: string }[] = [
    { value: "riwayat", label: t("Riwayat") },
    { value: "dashboard", label: t("Dashboard") },
  ];

  // The frame (Saldo card, left column) lives in the layout; these are the containers placed in its grid. On phones the right column dissolves
  // (`contents`) and the cards are ordered by hand. Desktop switches the right column between Riwayat and Dashboard via top SubNav.
  return (
    <>
      {/* Phones: sub-menu switcher (desktop uses the top-center SubNav). */}
      <div role="tablist" aria-label={t("Sub-menu")} className="order-0 flex shrink-0 gap-1 rounded-[20px] bg-card p-1.5 md:hidden">
        {homeTabs.map((o) => {
          const active = o.value === tab;
          return (
            <motion.button
              key={o.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(o.value)}
              whileTap={{ scale: 0.96 }}
              className="relative flex h-9 flex-1 items-center justify-center rounded-full text-[14px] font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              {active && (
                <motion.span
                  layoutId="home-mobile-tab"
                  transition={{ type: "spring", bounce: 0, duration: 0.35 }}
                  className="absolute inset-0 rounded-full bg-on-surface"
                />
              )}
              <span className={`relative ${active ? "text-card" : "text-on-surface-variant"}`}>{o.label}</span>
            </motion.button>
          );
        })}
      </div>

      {/* phones: shown on Riwayat; desktop: always occupies the left column's free height so Catat stays 1-click */}
      <CatatFlip
        className={`order-2 h-[440px] md:order-none md:col-start-1 md:row-start-2 md:h-auto md:min-h-0 ${tab === "dashboard" ? "hidden md:block" : ""}`}
        front={<ForYouCard title={t("For You")} sections={sections} />}
      />
      <Dialog open={cat.open} origin={cat.origin} onClose={cat.close} title={t("Kategori")} glass>
        <CategoryPanel breakdown={breakdown} periodQs={periodQs} pending={pending} />
      </Dialog>

      <div className="hidden md:col-start-1 md:row-start-3 md:block">
        <CatatButton up />
      </div>

      <div className="contents md:col-start-2 md:row-span-3 md:row-start-1 md:flex md:min-h-0 md:min-w-0 md:flex-col md:gap-4">
        <div className="order-1 empty:hidden md:order-none">{approval}</div>

        {tab === "dashboard" ? (
          <div className="order-2 flex min-h-0 flex-1 flex-col md:order-none">
            <DashboardView
              periodLabel={period.label}
              today={today}
              now={now}
              before={before}
              breakdown={breakdown}
              activity={activity}
              wallets={wallets}
              holdings={holdings}
              plan={plan}
              onOpenRiwayat={() => setTab("riwayat")}
              onPickCategory={(categoryId) => {
                set({ kategori: categoryId });
                setTab("riwayat");
              }}
            />
          </div>
        ) : (
          <>
            <section className="order-3 shrink-0 overflow-hidden rounded-[24px] bg-card p-4 md:order-none">
              <Heatmap totals={heat} kind={f.jenis === "income" ? "income" : "expense"} period={period} today={today} />
            </section>

            <section ref={listTop} className="order-5 flex min-w-0 scroll-mt-4 flex-col gap-3 rounded-[24px] bg-card p-3 md:order-none md:min-h-0 md:flex-1 md:p-4">
              <h2 className="font-display flex shrink-0 items-baseline gap-2.5 px-2 pt-1 text-[18px] leading-tight">
                {t("Riwayat")} <span className="font-sans text-[13px] tracking-normal text-on-surface-variant tabular-nums">{t("{n} transaksi", { n: cur.length })}</span>
              </h2>
              <FilterBar chip f={f} set={set} categories={categories} wallets={wallets} sort={{ by, dir }} />

              <div ref={listScroll} className="min-h-0 flex-1 md:overflow-y-auto">
                {pending ? (
                  <ListBones rows={8} />
                ) : sorted.length === 0 ? (
                  <EmptyState icon="receipt_long" title={t("Tidak ada transaksi")} />
                ) : (
                  <div className="space-y-2">
                    {groups.map((g) => (
                      <div key={g.key} className="space-y-2">
                        {g.key !== "all" && (
                          <div className="flex items-center justify-between gap-3 px-2 pt-3 pb-1 text-[13px] text-on-surface-variant">
                            <p className="tabular-nums">{dayHeader(g.key, locale)}</p>
                            <p className="flex items-center gap-3 tabular-nums">
                              {!!dayTotals.get(g.key)?.inc && (
                                <span className="flex items-center gap-0.5 text-positive">
                                  <Icon name="arrow_upward" className="text-[14px]" /> {formatRupiah(dayTotals.get(g.key)!.inc)}
                                </span>
                              )}
                              {!!dayTotals.get(g.key)?.exp && (
                                <span className="flex items-center gap-0.5 text-negative">
                                  <Icon name="arrow_downward" className="text-[14px]" /> {formatRupiah(dayTotals.get(g.key)!.exp)}
                                </span>
                              )}
                            </p>
                          </div>
                        )}
                        {g.items.map((t) => (
                          <TxCard
                            key={t.id}
                            tx={t}
                            walletName={walletName}
                            showDate={g.key === "all"}
                            open={row.isOpen(t.id)}
                            onToggle={() => row.toggle(t.id)}
                            actions={<TxActions tiles tx={t} allWallets={wallets} categories={categories} />}
                          />
                        ))}
                      </div>
                    ))}
                    {mobile ? (
                      sorted.length > limit && (
                        <div className="flex justify-center pt-2">
                          <Button variant="tonal" onClick={() => setLimit((l) => l + PAGE)}>
                            {t("Tampilkan lebih banyak ({n})", { n: sorted.length - limit })}
                          </Button>
                        </div>
                      )
                    ) : (
                      <div className="pt-2">
                        <Pagination page={shownPage} total={pages} onPage={goPage} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </>
  );
}
