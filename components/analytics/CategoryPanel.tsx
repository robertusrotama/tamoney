"use client";

import Link from "next/link";
import { useT } from "@/components/I18n";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { Bone } from "@/components/ui/Skeleton";
import type { categoryBreakdown } from "@/lib/reports";
import { CATEGORY_COLORS, CategoryDonut } from "./Charts";
import { Delta } from "./Delta";

/** Where the period's spending went: donut + one row per category, each opening that category's deep dive. */
export function CategoryPanel({ breakdown, periodQs, pending }: { breakdown: ReturnType<typeof categoryBreakdown>; periodQs: string; pending: boolean }) {
  const t = useT();
  if (pending)
    return (
      <div className="space-y-3">
        <Bone className="mx-auto size-40 rounded-full" />
        <Bone className="h-4" />
        <Bone className="h-4 w-4/5" />
      </div>
    );
  if (breakdown.length === 0)
    return (
      <EmptyState icon="donut_large" title={t("Belum ada pengeluaran")}>
        <p className="max-w-xs text-[15px]">{t("Pengeluaran yang dicatat di periode ini akan muncul di sini.")}</p>
      </EmptyState>
    );
  return (
    <>
      <CategoryDonut data={breakdown} links={breakdown.map((c) => `/analitik/kategori/${c.categoryId}?${periodQs}`)} />
      <ol>
        {breakdown.map((c, i) => (
          <li key={c.categoryId} className="border-b border-outline last:border-0">
            <Link href={`/analitik/kategori/${c.categoryId}?${periodQs}`} className="-mx-2 flex items-center gap-3 rounded-[10px] px-2 py-2 hover:bg-surface-dim">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px]">{c.name}</p>
                <p className="text-[13px] text-on-surface-variant tabular-nums">
                  {Math.round(c.share * 100)}% · <Money value={c.amount} />
                </p>
              </div>
              <Delta value={c.deltaVsPrev} invert />
              <Icon name="chevron_right" className="text-[20px] text-on-surface-variant/60" />
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}
