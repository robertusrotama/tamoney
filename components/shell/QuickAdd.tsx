"use client";

import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";
import { CatatFlow, type CatatStart } from "@/components/transactions/CatatFlow";
import type { CatatPhase } from "@/components/transactions/SavedScreen";
import { Dialog, useDialog } from "@/components/ui/Dialog";
import { FlipPanel } from "@/components/ui/FlipPanel";
import { useMedia } from "@/components/ui/useMedia";
import { useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import type { Category, Wallet } from "@/lib/types";
import { addTarget } from "./active";

const noop = () => () => {};
const POP = { type: "spring", bounce: 0.25, duration: 0.4 } as const;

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
          className="flex h-11 items-center gap-2 rounded-full bg-primary pr-4 pl-3.5 text-[15px] font-semibold whitespace-nowrap text-on-primary shadow-cta"
        >
          <Icon name={it.icon} className="text-[18px]" /> {it.label}
        </motion.button>
      ))}
    </motion.div>
  );
}

type Ctx = {
  menu: boolean;
  toggle: object;
  grey: ReactNode;
  plus: ReactNode;
  items: Item[];
  pick: (k: Item["key"]) => void;
  setDesk: (el: HTMLDivElement | null) => void;
  /** Catat is open inside the card of a <CatatFlip/> host instead of in a dialog */
  inline: boolean;
  /** the card has a form to save (not still on the photo step or reading a photo) */
  ready: boolean;
  /** receipt print lifecycle while open inline */
  phase: CatatPhase;
  form: ReactNode;
  closeInline: () => void;
  againInline: () => void;
  registerHost: () => () => void;
};
const QuickCtx = createContext<Ctx | null>(null);

/**
 * "Catat" on desktop (<CatatButton/>, placed by the page) and a floating + on a phone. Tapping it turns it into a
 * grey × and pops the options. Wraps the app shell so the button can sit anywhere in it.
 */
export function QuickAdd({
  wallets,
  categories,
  budgetPeriod,
  children,
}: {
  wallets: Wallet[];
  categories: Category[];
  budgetPeriod?: { id: string; label: string };
  children: ReactNode;
}) {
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
  const [picker, setPicker] = useState<HTMLInputElement | null>(null); // state, not a ref: `pick` is passed through context
  const [desk, setDesk] = useState<HTMLDivElement | null>(null); // the CatatButton, when the page shows one
  const phone = useRef<HTMLDivElement>(null);

  // Where a page has a <CatatFlip/> (Riwayat), Catat opens in that card on desktop; anywhere else it is a dialog.
  const [hosts, setHosts] = useState(0);
  const [inline, setInline] = useState<CatatStart | null>(null);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<CatatPhase>("idle");
  const wide = useMedia("(min-width: 768px)");
  const registerHost = useCallback(() => {
    setHosts((n) => n + 1);
    return () => {
      setHosts((n) => n - 1);
      setInline(null);
      setReady(false);
      setPhase("idle");
    };
  }, []);
  const closeInline = useCallback(() => {
    setInline(null);
    setReady(false);
    setPhase("idle");
  }, []);
  const againInline = useCallback(() => {
    setInline({ step: "form" });
    setPhase("idle");
    setOpens((n) => n + 1);
  }, []);
  const flipped = inline !== null && hosts > 0;

  const open = (s: CatatStart) => {
    setMenu(false);
    setPhase("idle");
    setOpens((n) => n + 1);
    if (hosts > 0 && wide) return setInline(s);
    setStart(s);
    d.show();
  };
  const pick = (k: Item["key"]) => {
    if (k === "manual") return open({ step: "form" });
    setMenu(false);
    picker?.click();
  };

  // Close the options on an outside press or Esc.
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => ![desk, phone.current].some((a) => a?.contains(e.target as Node)) && setMenu(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu, desk]);

  // Esc turns the card back over (unless a dialog is in front or a save is mid-print).
  useEffect(() => {
    if (!flipped) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && phase !== "printing" && !document.querySelector("dialog[open]") && closeInline();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [flipped, phase, closeInline]);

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
    <motion.span aria-hidden className="absolute inset-0 rounded-full bg-gray" initial={false} animate={{ opacity: menu ? 1 : 0 }} transition={POP} />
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
    <QuickCtx.Provider
      value={{
        menu,
        toggle,
        grey,
        plus,
        items,
        pick,
        setDesk,
        inline: flipped,
        ready,
        phase,
        closeInline,
        againInline,
        registerHost,
        form: flipped && (
          <CatatFlow
            key={opens}
            wallets={wallets}
            categories={categories}
            budgetPeriod={budgetPeriod}
            start={inline}
            external
            onReady={setReady}
            onPhase={setPhase}
            onDone={closeInline}
          />
        ),
      }}
    >
      {children}

      {/* Portaled to <body>: inside the header's glass (backdrop-filter) a fixed child is positioned
          relative to the header, which Safari pins to the top of the page. */}
      {mounted &&
        createPortal(
          direct ? (
            <div className="fixed right-4 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] [@media(display-mode:standalone)]:bottom-[max(0.5rem,calc(env(safe-area-inset-bottom)-1rem))] z-40 md:hidden">
              <motion.button
                type="button"
                // The page renders exactly one add button (Buat goal / Tambah tagihan / Catat gaji / Tambah dompet); press it.
                onClick={press}
                aria-label={onBudget ? t("Catat gaji") : target === "wallet" ? t("Tambah Dompet") : t("Buat goal atau tagihan")}
                whileTap={{ scale: 0.9 }}
                className="flex size-[60px] items-center justify-center rounded-full bg-primary text-[30px] text-white shadow-pop"
              >
                <Icon name="add" className="text-[1em]" />
              </motion.button>
            </div>
          ) : (
            <div ref={phone} className="fixed right-4 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] [@media(display-mode:standalone)]:bottom-[max(0.5rem,calc(env(safe-area-inset-bottom)-1rem))] z-40 md:hidden">
              <AnimatePresence>{menu && <Menu items={items} onPick={pick} up />}</AnimatePresence>
              <motion.button
                {...toggle}
                whileTap={{ scale: 0.9 }}
                className="relative flex size-[60px] items-center justify-center overflow-hidden rounded-full bg-primary text-[30px] text-white shadow-pop"
              >
                {grey}
                <span className="relative">{plus}</span>
              </motion.button>
            </div>
          ),
          document.body,
        )}

      <input
        ref={setPicker}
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
        <CatatFlow key={opens} wallets={wallets} categories={categories} onDone={d.close} budgetPeriod={budgetPeriod} start={start} />
      </Dialog>
    </QuickCtx.Provider>
  );
}

/** The desktop Catat button; its two options pop out of it (`up` = above it, for a button at the bottom of a column). While Catat is open in the card it becomes Simpan. */
export function CatatButton({ className = "h-14", up }: { className?: string; up?: boolean }) {
  const c = useContext(QuickCtx)!;
  const t = useT();
  const look = `relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-primary text-[15px] font-semibold text-on-primary ${className}`;
  return (
    <div
      ref={(el) => {
        c.setDesk(el);
      }}
      className="relative"
    >
      {c.inline ? (
        c.phase === "done" ? (
          <div className="grid grid-cols-[1fr_1.35fr] gap-2.5">
            <motion.button
              type="button"
              onClick={c.closeInline}
              whileTap={{ scale: 0.97 }}
              className={`flex w-full items-center justify-center rounded-full bg-card text-[15px] font-semibold text-on-surface ${className}`}
            >
              {t("Tutup")}
            </motion.button>
            <motion.button type="button" onClick={c.againInline} whileTap={{ scale: 0.97 }} className={look}>
              <Icon name="add" className="text-[18px]" />
              <span>{t("Tambah lagi")}</span>
            </motion.button>
          </div>
        ) : c.phase === "printing" ? (
          <button type="button" disabled className={`${look} pointer-events-none opacity-70`}>
            {t("Mencetak struk…")}
          </button>
        ) : (
          <motion.button
            type="submit"
            form="catat-form"
            disabled={!c.ready}
            data-save="button"
            whileTap={{ scale: 0.97 }}
            className={`${look} disabled:pointer-events-none disabled:opacity-50`}
          >
            {t("Simpan")}
          </motion.button>
        )
      ) : (
        <>
          <motion.button {...c.toggle} whileTap={{ scale: 0.97 }} className={look}>
            {c.grey}
            <span className="relative text-[18px]">{c.plus}</span>
            <span className="relative">{t("Catat transaksi")}</span>
          </motion.button>
          <AnimatePresence>{c.menu && <Menu items={c.items} onPick={c.pick} up={up} />}</AnimatePresence>
        </>
      )}
    </div>
  );
}

/** Riwayat's summary card: on desktop it turns over into Catat's form (see FlipPanel); on a phone Catat stays a dialog. */
export function CatatFlip({ front, className = "" }: { front: ReactNode; className?: string }) {
  const c = useContext(QuickCtx)!;
  const t = useT();
  const { registerHost } = c;
  useEffect(() => registerHost(), [registerHost]);
  return <FlipPanel flipped={c.inline} front={front} back={c.form} title={t("Catat Transaksi")} onClose={c.closeInline} className={className} />;
}
