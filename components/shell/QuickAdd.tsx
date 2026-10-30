"use client";

import { motion } from "motion/react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { TxForm } from "@/components/transactions/TxForm";
import { Button } from "@/components/ui/Button";
import { Dialog, useDialog } from "@/components/ui/Dialog";
import { useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import type { Category, Wallet } from "@/lib/types";

const noop = () => () => {};

/** "Catat" in the toolbar (desktop) and a floating + (mobile); the form grows out of whichever was tapped. */
export function QuickAdd({ wallets, categories, budgetPeriod }: { wallets: Wallet[]; categories: Category[]; budgetPeriod?: { id: string; label: string } }) {
  const d = useDialog();
  const t = useT();
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  ); // document.body exists only on the client
  // ?scan=1: opened by the iPhone "share struk" Shortcut (screenshot already on the clipboard).
  const [scanPrompt, setScanPrompt] = useState(false);
  const { show } = d;
  useEffect(() => {
    const url = new URL(location.href);
    if (!url.searchParams.has("scan")) return;
    url.searchParams.delete("scan");
    history.replaceState(history.state, "", url);
    setScanPrompt(true);
    show();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, on arrival
  return (
    <>
      <span className="hidden md:contents">
        <Button size="sm" onClick={d.show} className="h-9">
          <Icon name="add" className="text-[18px]" /> {t("Catat")}
        </Button>
      </span>
      {/* Portaled to <body>: inside the header's glass (backdrop-filter) a fixed child is positioned
          relative to the header, which Safari pins to the top of the page. */}
      {mounted &&
        createPortal(
          <motion.button
            type="button"
            onClick={d.show}
            aria-label={t("Catat transaksi")}
            whileTap={{ scale: 0.9 }}
            className="fixed right-5 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex size-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-[0_8px_24px_-6px_rgb(0_122_255/0.6)] md:hidden"
          >
            <Icon name="add" className="text-[30px]" />
          </motion.button>,
          document.body,
        )}
      <Dialog open={d.open} origin={d.origin} onClose={d.close} title={t("Catat Transaksi")}>
        <TxForm wallets={wallets} categories={categories} onDone={d.close} budgetPeriod={budgetPeriod} scanPrompt={scanPrompt} />
      </Dialog>
    </>
  );
}
