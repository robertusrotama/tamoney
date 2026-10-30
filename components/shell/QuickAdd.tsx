"use client";

import { motion } from "motion/react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { CatatFlow, type CatatStart } from "@/components/transactions/CatatFlow";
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
  // Every open starts fresh at "Manual or foto?"; the iPhone Shortcut arrives with the receipt's text in
  // #struk=… (a fragment never reaches the server or its logs) and goes straight to detection. ?scan=1 = photo picker.
  const [start, setStart] = useState<CatatStart>({ step: "choose" });
  const [opens, setOpens] = useState(0);
  const open = (s: CatatStart, e?: { currentTarget: Element }) => {
    setStart(s);
    setOpens((n) => n + 1);
    d.show(e);
  };
  useEffect(() => {
    const url = new URL(location.href);
    const text = url.hash.startsWith("#struk=") ? decodeURIComponent(url.hash.slice(7)) : null;
    if (!text && !url.searchParams.has("scan")) return;
    url.hash = "";
    url.searchParams.delete("scan");
    history.replaceState(history.state, "", url);
    open({ step: "photo", text: text ?? undefined });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, on arrival
  return (
    <>
      <span className="hidden md:contents">
        <Button size="sm" onClick={(e) => open({ step: "choose" }, e)} className="h-9">
          <Icon name="add" className="text-[18px]" /> {t("Catat")}
        </Button>
      </span>
      {/* Portaled to <body>: inside the header's glass (backdrop-filter) a fixed child is positioned
          relative to the header, which Safari pins to the top of the page. */}
      {mounted &&
        createPortal(
          <motion.button
            type="button"
            onClick={(e) => open({ step: "choose" }, e)}
            aria-label={t("Catat transaksi")}
            whileTap={{ scale: 0.9 }}
            className="fixed right-5 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex size-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-[0_8px_24px_-6px_rgb(0_122_255/0.6)] md:hidden"
          >
            <Icon name="add" className="text-[30px]" />
          </motion.button>,
          document.body,
        )}
      <Dialog open={d.open} origin={d.origin} onClose={d.close} title={t("Catat Transaksi")}>
        <CatatFlow key={opens} wallets={wallets} categories={categories} onDone={d.close} budgetPeriod={budgetPeriod} start={start} />
      </Dialog>
    </>
  );
}
