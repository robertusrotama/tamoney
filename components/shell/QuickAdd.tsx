"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";
import { CatatFlow, type CatatStart } from "@/components/transactions/CatatFlow";
import { Dialog, useDialog } from "@/components/ui/Dialog";
import { useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import type { Category, Wallet } from "@/lib/types";
import { addTarget } from "./active";

const noop = () => () => {};
const POP = { type: "spring", bounce: 0.25, duration: 0.4 } as const;
const GREY = "#8e8e93";

type Item = { key: "photo" | "manual"; icon: string; label: string };

/**
 * The two ways in: pills that pop out of the + (below it in the desktop toolbar, above the floating + on a phone)
 * and tuck back into it on close, nearest pill first. "Pakai foto" opens the photo picker (iOS offers camera or library).
 */
function Menu({ items, onPick, up }: { items: Item[]; onPick: (k: Item["key"]) => void; up?: boolean }) {
  const near = up ? -1 : 1; // stagger starts at the pill closest to the +
  return (
    <motion.div
      className={`absolute right-0 z-50 flex flex-col items-end gap-2 ${up ? "bottom-full mb-3" : "top-full mt-2"}`}
      initial="hidden"
      animate="shown"
      exit="hidden"
      variants={{
        shown: { transition: { staggerChildren: 0.06, staggerDirection: near } },
        hidden: { transition: { staggerChildren: 0.04, staggerDirection: -near } },
      }}
    >
      {items.map((it) => (
        <motion.button
          key={it.key}
          type="button"
          onClick={() => onPick(it.key)}
          variants={{ hidden: { opacity: 0, scale: 0.5, y: up ? 18 : -18 }, shown: { opacity: 1, scale: 1, y: 0 } }}
          transition={POP}
          style={{ originX: 1, originY: up ? 1 : 0 }}
          whileTap={{ scale: 0.94 }}
          className="flex h-11 items-center gap-2 rounded-full bg-primary pr-4 pl-3.5 text-[15px] font-semibold whitespace-nowrap text-on-primary shadow-[0_10px_24px_-8px_rgb(0_122_255/0.6)]"
        >
          <Icon name={it.icon} className="text-[18px]" /> {it.label}
        </motion.button>
      ))}
    </motion.div>
  );
}

/** "Catat" in the toolbar (desktop) and a floating + (mobile). Tapping it turns it into a grey × and pops the options. */
export function QuickAdd({ wallets, categories, budgetPeriod }: { wallets: Wallet[]; categories: Category[]; budgetPeriod?: { id: string; label: string } }) {
  const d = useDialog();
  const t = useT();
  const path = usePathname();
  // In Rencana (and the budget pages) + presses the page's own add button instead of opening Catat.
  const target = addTarget(path, useSearchParams().get("tab"));
  const onBudget = target === "salary";
  const direct = target !== "catat";
  const press = () => document.querySelector<HTMLElement>("[data-add]")?.click();
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  ); // document.body exists only on the client
  const [menu, setMenu] = useState(false);
  const [start, setStart] = useState<CatatStart>({ step: "form" });
  const [opens, setOpens] = useState(0);
  const picker = useRef<HTMLInputElement>(null);
  const desk = useRef<HTMLSpanElement>(null);
  const phone = useRef<HTMLDivElement>(null);

  const open = (s: CatatStart) => {
    setMenu(false);
    setStart(s);
    setOpens((n) => n + 1);
    d.show();
  };
  const pick = (k: Item["key"]) => {
    if (k === "manual") return open({ step: "form" });
    setMenu(false);
    picker.current?.click();
  };

  // Close the options on an outside press or Esc.
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => ![desk.current, phone.current].some((a) => a?.contains(e.target as Node)) && setMenu(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  // The iPhone Shortcut arrives with the receipt's Live Text in #struk=… (a fragment never reaches the server
  // or its logs) and goes straight to detection. ?scan=1 = the photo step.
  useEffect(() => {
    const url = new URL(location.href);
    const text = url.hash.startsWith("#struk=") ? decodeURIComponent(url.hash.slice(7)) : null;
    if (!text && !url.searchParams.has("scan")) return;
    url.hash = "";
    url.searchParams.delete("scan");
    history.replaceState(history.state, "", url);
    open({ step: "photo", text: text ?? undefined });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, on arrival

  const items: Item[] = [
    { key: "photo", icon: "photo_camera", label: t("Pakai foto") },
    { key: "manual", icon: "edit_note", label: t("Isi manual") },
  ];
  // + turns into × with a spin; a grey layer fades in over the primary color (theme-safe, no color tween).
  const grey = (
    <motion.span
      aria-hidden
      className="absolute inset-0 rounded-full"
      style={{ background: GREY }}
      initial={false}
      animate={{ opacity: menu ? 1 : 0 }}
      transition={POP}
    />
  );
  const plus = (
    <motion.span animate={{ rotate: menu ? 135 : 0 }} transition={POP} className="flex">
      <Icon name="add" className="text-[1em]" />
    </motion.span>
  );
  const toggle = {
    type: "button" as const,
    onClick: () => setMenu((m) => !m),
    "aria-expanded": menu,
    "aria-label": menu ? t("Tutup") : t("Catat transaksi"),
  };

  return (
    <>
      <span ref={desk} className="relative hidden md:block">
        {onBudget ? (
          <motion.button
            type="button"
            onClick={press}
            whileTap={{ scale: 0.95 }}
            className="flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-[15px] font-semibold text-white"
          >
            <Icon name="payments" className="text-[18px]" /> {t("Catat gaji")}
          </motion.button>
        ) : (
        <motion.button
          {...toggle}
          whileTap={{ scale: 0.95 }}
          className="relative flex h-9 items-center gap-1.5 overflow-hidden rounded-full bg-primary px-3.5 text-[15px] font-semibold text-white"
        >
          {grey}
          <span className="relative text-[18px]">{plus}</span>
          <span className="relative">{t("Catat")}</span>
        </motion.button>
        )}
        <AnimatePresence>{menu && <Menu items={items} onPick={pick} />}</AnimatePresence>
      </span>

      {/* Portaled to <body>: inside the header's glass (backdrop-filter) a fixed child is positioned
          relative to the header, which Safari pins to the top of the page. */}
      {mounted &&
        createPortal(
          direct ? (
            <div className="fixed right-4 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 md:hidden">
              <motion.button
                type="button"
                // The page renders exactly one add button (Buat goal / Tambah tagihan / Catat gaji); press it.
                onClick={press}
                aria-label={onBudget ? t("Catat gaji") : t("Buat goal atau tagihan")}
                whileTap={{ scale: 0.9 }}
                className="flex size-[60px] items-center justify-center rounded-full bg-primary text-[30px] text-white shadow-[0_8px_24px_-6px_rgb(0_0_0/0.35)]"
              >
                <Icon name="add" className="text-[1em]" />
              </motion.button>
            </div>
          ) : (
          <div ref={phone} className="fixed right-4 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 md:hidden">
            <AnimatePresence>{menu && <Menu items={items} onPick={pick} up />}</AnimatePresence>
            <motion.button
              {...toggle}
              whileTap={{ scale: 0.9 }}
              className="relative flex size-[60px] items-center justify-center overflow-hidden rounded-full bg-primary text-[30px] text-white shadow-[0_8px_24px_-6px_rgb(0_0_0/0.35)]"
            >
              {grey}
              <span className="relative">{plus}</span>
            </motion.button>
          </div>
          ),
          document.body,
        )}

      <input
        ref={picker}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) open({ step: "photo", file });
        }}
      />
      <Dialog open={d.open} origin={d.origin} onClose={d.close} title={t("Catat Transaksi")} fullMobile>
        <CatatFlow
          key={opens}
          wallets={wallets}
          categories={categories}
          onDone={d.close}
          budgetPeriod={budgetPeriod}
          start={start}
        />
      </Dialog>
    </>
  );
}
