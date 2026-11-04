"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import { useLocale, useT } from "@/components/I18n";
import { Pagination } from "@/components/ui/Pagination";
import { useMedia } from "@/components/ui/useMedia";
import { TxActions } from "@/components/transactions/TxActions";
import { TxList, TxRow } from "@/components/transactions/TxRow";
import { Button, IconButton } from "@/components/ui/Button";
import { Dialog, useDialog } from "@/components/ui/Dialog";
import { Card, EmptyState, Label } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { Bone, ListBones } from "@/components/ui/Skeleton";
import { groupTxs, sortTxs, type Dir, type SortBy } from "@/lib/drilldown";
import type { DailyTotals } from "@/lib/heatmap";
import { filterRows, periodParams, type Period } from "@/lib/period";
import type { TxWithCategory } from "@/lib/queries";
import { categoryBreakdown, monthTotals, pctChange } from "@/lib/reports";
import type { Category, Wallet } from "@/lib/types";
import { CategoryPanel } from "./CategoryPanel";
import { Delta } from "./Delta";
import { Heatmap } from "./Heatmap";
import { SortControl } from "./Drilldown";
import { MultiSelect, SearchField, SingleSelect } from "./Filters";
import { PeriodBar, usePeriodPending } from "./Period";
import { csv, useUrlState } from "./useUrlState";

export { Delta };

export type FilterInit = { q: string; kategori: string; dompet: string; jenis: string; urut: string; arah: string };

const KIND_OPTIONS = [
  { value: "all", label: "Semua" },
  { value: "expense", label: "Keluar" },
  { value: "income", label: "Masuk" },
  { value: "transfer", label: "Transfer" },
];
const PAGE = 60; // mobile: rows per "show more"
const PER_PAGE = 20; // desktop: rows per page

export const dayHeader = (d: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/** Filter bar shared by Analitik and the category deep dive: search, multi-select category/wallet, single kind. */
export function FilterBar({
  f,
  set,
  categories,
  wallets,
  show = { categories: true, kind: true },
  date,
  dateCompact,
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
}) {
  const t = useT();
  const active = !!(f.q || f.kategori || f.dompet || (f.jenis && f.jenis !== "all"));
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
        {show.categories && (
          <MultiSelect
            label={t("Kategori")}
            selected={csv(f.kategori)}
            onChange={(v) => set({ kategori: v.join(",") })}
            options={categories.map((c) => ({ value: c.id, label: c.name, icon: c.icon, group: c.kind === "expense" ? t("Pengeluaran") : t("Pemasukan") }))}
          />
        )}
        <MultiSelect
          label={t("Dompet")}
          selected={csv(f.dompet)}
          onChange={(v) => set({ dompet: v.join(",") })}
          options={wallets.map((w) => ({ value: w.id, label: w.name, hint: w.archived_at ? t("Arsip") : undefined }))}
        />
        {show.kind && (
          <SingleSelect
            label={t("Jenis")}
            value={f.jenis || "all"}
            defaultValue="all"
            onChange={(jenis) => set({ jenis })}
            options={KIND_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))}
          />
        )}
        <AnimatePresence>
          {active && (
            <motion.span key="reset" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
              <Button variant="ghost" size="sm" className="h-9" onClick={() => set({ q: "", kategori: "", dompet: "", jenis: "" })}>
                <Icon name="close" className="text-[16px]" /> {t("Reset")}
              </Button>
            </motion.span>
          )}
        </AnimatePresence>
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
  initial,
}: {
  rows: TxWithCategory[];
  prevRows: TxWithCategory[];
  wallets: Wallet[];
  categories: Category[];
  period: Period;
  today: string;
  /** Per-day totals over the last year, for the heatmap. */
  heat: DailyTotals;
  initial: FilterInit;
}) {
  const pending = usePeriodPending();
  const cat = useDialog();
  const t = useT();
  const locale = useLocale();
  const [f, set] = useUrlState(initial);
  const [limit, setLimit] = useState(PAGE);
  const [page, setPage] = useState(1);
  const mobile = useMedia("(max-width: 767px)");
  const listTop = useRef<HTMLElement>(null);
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
  const goPage = (p: number) => {
    setPage(p);
    listTop.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  const names = new Map(wallets.map((w) => [w.id, w.name]));
  const walletName = (id: string) => names.get(id) ?? "—";
  const periodQs = new URLSearchParams(periodParams(period, 0)).toString();
  const h2 = "text-[20px] font-bold tracking-[-0.01em]";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 px-1">
        <h1 className="large-title">{t("Analitik")}</h1>
        <IconButton onClick={cat.show} aria-label={t("Kategori")} tone="primary">
          <Icon name="donut_large" className="text-[22px]" />
        </IconButton>
      </div>
      <Dialog open={cat.open} origin={cat.origin} onClose={cat.close} title={t("Kategori")} glass>
        <CategoryPanel breakdown={breakdown} periodQs={periodQs} pending={pending} />
      </Dialog>
      <Heatmap totals={heat} kind={f.jenis === "income" ? "income" : "expense"} period={period} today={today} />
      <FilterBar f={f} set={set} categories={categories} wallets={wallets} date={<PeriodBar period={period} today={today} />}
        dateCompact={<PeriodBar compact period={period} today={today} />}
      />

      {pending ? (
        <Bone className="h-[104px] rounded-[14px]" />
      ) : (
        <section className="grid grid-cols-2 overflow-hidden rounded-[14px] bg-card">
          {[
            { label: t("Pengeluaran"), value: now.expense, delta: <Delta value={pctChange(now.expense, before.expense)} invert /> },
            { label: t("Pemasukan"), value: now.income, delta: <Delta value={pctChange(now.income, before.income)} /> },
          ].map((c) => (
            <div key={c.label} className="border-r border-outline p-4 last:border-0">
              <Label>{c.label}</Label>
              <Money value={c.value} sign="none" className="block text-[22px] font-bold tracking-[-0.02em] sm:text-[24px]" />
              <p className="text-[13px] text-on-surface-variant">
                {c.delta} {t("vs periode sebelumnya")}
              </p>
            </div>
          ))}
        </section>
      )}

        <section ref={listTop} className="min-w-0 scroll-mt-20">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-1 sm:mb-2">
            <h2 className={h2}>
              {t("Riwayat")} <span className="text-[15px] font-medium text-on-surface-variant tabular-nums">{cur.length}</span>
            </h2>
            <div className="w-full sm:w-80">
              <SortControl by={by} dir={dir} onChange={(urut, arah) => set({ urut, arah })} />
            </div>
          </div>
          {pending ? (
            <ListBones rows={8} />
          ) : sorted.length === 0 ? (
            <Card>
              <EmptyState icon="receipt_long" title={t("Tidak ada transaksi")} />
            </Card>
          ) : (
            <div className="space-y-5">
              {groups.map((g) => (
                <div key={g.key}>
                  {g.key !== "all" && <p className="mb-1.5 px-1 text-[13px] font-semibold text-on-surface-variant uppercase">{dayHeader(g.key, locale)}</p>}
                  <TxList>
                    {g.items.map((t) => (
                      <TxRow
                        key={t.id}
                        tx={t}
                        walletName={walletName}
                        showDate={g.key === "all"}
                        actions={<TxActions tx={t} allWallets={wallets} categories={categories} />}
                      />
                    ))}
                  </TxList>
                </div>
              ))}
              {mobile ? (
                sorted.length > limit && (
                  <div className="flex justify-center">
                    <Button variant="tonal" onClick={() => setLimit((l) => l + PAGE)}>
                      {t("Tampilkan lebih banyak ({n})", { n: sorted.length - limit })}
                    </Button>
                  </div>
                )
              ) : (
                <Pagination page={shownPage} total={pages} onPage={goPage} />
              )}
            </div>
          )}
        </section>
    </div>
  );
}
