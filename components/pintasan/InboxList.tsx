"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition } from "react";
import { useLocale, useT } from "@/components/I18n";
import { Button } from "@/components/ui/Button";
import { EmptyState, Card } from "@/components/ui/EmptyState";
import { fieldClass, FormError } from "@/components/ui/Field";
import { dismissInboxItem, saveInboxItem, saveInboxTransfer } from "@/lib/actions/inbox";
import { formatRupiah } from "@/lib/money";
import type { Category } from "@/lib/types";

export type InboxItem = {
  id: string;
  sender: string;
  raw_text: string;
  parsed: boolean;
  kind: "income" | "expense" | null;
  amount: number | null;
  merchant: string | null;
  occurred_at: string | null;
  wallet_id: string | null;
  maybe_transfer: boolean;
};
type WalletOption = { id: string; name: string };

function Row({ item, wallets, categories }: { item: InboxItem; wallets: WalletOption[]; categories: Category[] }) {
  const t = useT();
  const locale = useLocale();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [transfer, setTransfer] = useState(false);
  const kind = item.kind ?? "expense";
  const options = categories.filter((c) => c.kind === kind);
  const [walletId, setWalletId] = useState(item.wallet_id ?? wallets[0]?.id ?? "");
  const [toWalletId, setToWalletId] = useState(wallets.find((w) => w.id !== walletId)?.id ?? "");
  const [categoryId, setCategoryId] = useState(options.find((c) => c.name === "Lainnya")?.id ?? options[0]?.id ?? "");

  const run = (action: () => Promise<{ error?: string }>) =>
    start(async () => {
      const r = await action();
      setError(r.error);
    });

  const when = item.occurred_at
    ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(item.occurred_at))
    : null;

  return (
    <motion.li layout exit={{ opacity: 0, height: 0 }} transition={{ type: "spring", bounce: 0, duration: 0.35 }} className="overflow-hidden">
      <Card className="space-y-3">
        {item.parsed && item.amount !== null ? (
          <div className="flex items-baseline justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[17px] font-semibold">{item.merchant || t("Tanpa nama")}</p>
              <p className="text-[13px] text-on-surface-variant">{[when, item.sender].filter(Boolean).join(" · ")}</p>
            </div>
            <p className={`shrink-0 text-[17px] font-semibold tabular-nums ${kind === "income" ? "text-positive" : ""}`}>
              {kind === "income" ? "+" : "-"}
              {formatRupiah(item.amount)}
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            <p className="text-[15px] font-semibold">{t("Email tidak terbaca")}</p>
            <p className="text-[13px] text-on-surface-variant">{item.sender}</p>
            <pre className="max-h-40 overflow-auto rounded-[8px] bg-surface-dim p-2.5 text-[12px] whitespace-pre-wrap">{item.raw_text}</pre>
            <p className="text-[13px] text-on-surface-variant">{t("Catat manual lewat tombol Catat, lalu abaikan item ini.")}</p>
          </div>
        )}

        {item.parsed && item.amount !== null && (
          <>
            {item.maybe_transfer && <p className="text-[13px] font-semibold text-primary">{t("Mungkin transfer antar-rekening")}</p>}
            <div className="grid grid-cols-2 gap-2">
              <select aria-label={t("Dompet")} value={walletId} onChange={(e) => setWalletId(e.target.value)} className={fieldClass}>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
              {transfer ? (
                <select aria-label={t("Dompet tujuan")} value={toWalletId} onChange={(e) => setToWalletId(e.target.value)} className={fieldClass}>
                  {wallets.filter((w) => w.id !== walletId).map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              ) : (
                <select aria-label={t("Kategori")} value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={fieldClass}>
                  {options.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              )}
            </div>
          </>
        )}

        <FormError message={error} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="tonal" size="sm" disabled={pending} onClick={() => run(() => dismissInboxItem(item.id))}>
            {t("Abaikan")}
          </Button>
          {item.parsed && item.amount !== null && (
            <>
              {item.maybe_transfer && (
                <Button type="button" variant="tonal" size="sm" disabled={pending} onClick={() => (transfer ? setTransfer(false) : setTransfer(true))}>
                  {transfer ? t("Bukan transfer") : t("Jadikan transfer")}
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                disabled={pending || !walletId || (transfer ? !toWalletId : !categoryId)}
                onClick={() =>
                  run(() =>
                    transfer
                      ? saveInboxTransfer({ id: item.id, walletId, toWalletId })
                      : saveInboxItem({ id: item.id, kind, walletId, categoryId }),
                  )
                }
              >
                {pending ? t("Menyimpan…") : t("Simpan")}
              </Button>
            </>
          )}
        </div>
      </Card>
    </motion.li>
  );
}

export function InboxList({ items, wallets, categories }: { items: InboxItem[]; wallets: WalletOption[]; categories: Category[] }) {
  const t = useT();
  if (!items.length)
    return (
      <EmptyState icon="inbox" title={t("Tidak ada yang perlu ditinjau")}>
        <p className="max-w-xs text-[15px]">{t("Transaksi dari email bank yang belum bisa dicatat otomatis akan masuk ke sini.")}</p>
      </EmptyState>
    );
  return (
    <ul className="space-y-3">
      <AnimatePresence initial={false}>
        {items.map((it) => (
          <Row key={it.id} item={it} wallets={wallets} categories={categories} />
        ))}
      </AnimatePresence>
    </ul>
  );
}
