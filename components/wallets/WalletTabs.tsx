"use client";

import { AnimatePresence, motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useT } from "@/components/I18n";
import { Card, EmptyState } from "@/components/ui/EmptyState";
import { Money } from "@/components/ui/Money";
import { Segmented } from "@/components/ui/Segmented";
import type { Wallet } from "@/lib/types";
import { loanUsage, walletGroup, walletTab } from "@/lib/wallet-groups";
import { WalletStacks } from "./WalletCard";

/**
 * Dompet sub-menus: Saving (debit, e-wallet, cash) | Loan (credit card, Pay Later) | Other (investments).
 * The tab lives only in ?tab= (like Rencana); switching is instant via history.replaceState, which Next feeds back
 * into useSearchParams.
 */
export function WalletTabs({ wallets }: { wallets: Wallet[] }) {
  const t = useT();
  const tab = walletTab(useSearchParams().get("tab"));
  const set = (v: string) => {
    const sp = new URLSearchParams(window.location.search);
    sp.set("tab", v);
    window.history.replaceState(null, "", `${window.location.pathname}?${sp}`);
  };
  const shown = wallets.filter((w) => walletGroup(w.type) === tab);
  const used = shown.reduce((s, w) => s + loanUsage(w.balance, w.credit_limit).used, 0);

  return (
    <div className="space-y-6">
      <div className="sm:max-w-sm">
        <Segmented
          glass
          value={tab}
          onChange={set}
          options={[
            { value: "saving", label: t("Saving") },
            { value: "loan", label: t("Loan") },
            { value: "other", label: t("Other") },
          ]}
        />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }} className="space-y-6">
          {tab === "loan" && shown.length > 0 && (
            <div className="px-1">
              <p className="text-[13px] font-semibold tracking-[0.04em] text-on-surface-variant uppercase">{t("Total terpakai")}</p>
              <Money value={used} sensitive className="block text-[28px] leading-tight font-bold tracking-[-0.02em]" />
              <p className="text-[13px] text-on-surface-variant">{t("Tidak ikut saldo total")}</p>
            </div>
          )}
          {shown.length === 0 ? (
            <Card>
              <EmptyState icon="account_balance_wallet" title={t("Belum ada dompet di sini")}>
                <p className="text-[15px]">{t("Ketuk Tambah untuk membuat dompet dengan jenis di kelompok ini.")}</p>
              </EmptyState>
            </Card>
          ) : (
            <WalletStacks wallets={shown} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
