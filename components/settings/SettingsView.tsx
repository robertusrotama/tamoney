"use client";

import { motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useT } from "@/components/I18n";
import { IconButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { SignOutButton } from "./AccountSettings";

const TABS = [
  { id: "akun", label: "Akun", icon: "person" },
  { id: "tampilan", label: "Tampilan", icon: "palette" },
  { id: "bahasa", label: "Bahasa", icon: "language" },
  { id: "transaksi", label: "Transaksi", icon: "swap_horiz" },
  { id: "kategori", label: "Kategori", icon: "category" },
  { id: "budget", label: "Budget", icon: "pie_chart" },
  { id: "pintasan", label: "Pintasan", icon: "bolt" },
] as const;

export type SettingsTab = (typeof TABS)[number]["id"];

const SPRING = { type: "spring", bounce: 0, duration: 0.35 } as const;
const enter = { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { type: "spring", bounce: 0, duration: 0.4 } } as const;

/**
 * Pengaturan like Settings on iPad / Mac: the categories as a list on the left (under the profile card), the picked one's
 * settings on the right. `?tab=` holds the pick. Desktop always shows both (Akun by default); phones show the list until a
 * category is opened, then only its settings with a back button. The panes are server-rendered by the page.
 */
export function SettingsView({ panes }: { panes: Record<SettingsTab, ReactNode> }) {
  const t = useT();
  const param = useSearchParams().get("tab");
  const open = TABS.find((x) => x.id === param); // undefined on the phone's list screen
  const current = open ?? TABS[0];
  const go = (id: SettingsTab | null) => {
    const sp = new URLSearchParams(window.location.search);
    if (id) sp.set("tab", id);
    else sp.delete("tab");
    const q = sp.size ? `?${sp}` : "";
    window.history.replaceState(null, "", `${window.location.pathname}${q}`);
  };

  return (
    // The frame (nav, profile) is in the layout: these containers fill its grid.
    <>
      <section className={`flex-col rounded-[24px] bg-card p-2 md:col-start-1 md:row-start-3 md:min-h-0 md:flex md:overflow-y-auto ${open ? "hidden" : "flex"}`}>
        <div role="tablist" aria-orientation="vertical" className="flex flex-col gap-1">
          {TABS.map((x) => {
            const on = x.id === current.id;
            return (
              <motion.button
                key={x.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => go(x.id)}
                whileTap={{ scale: 0.98 }}
                data-cursor="block"
                className="group relative flex h-14 items-center gap-3 rounded-[16px] px-3 text-left text-[15px] focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                {/* hover: a soft fill under inactive rows (desktop), like the Settings sidebar on iPad/Mac */}
                {!on && <span className="absolute inset-0 rounded-[16px] bg-on-surface/0 transition-colors group-hover:bg-on-surface/5 group-active:bg-on-surface/10" />}
                {/* one blue highlight that slides to the picked category (desktop only: phones show a plain list) */}
                {on && <motion.span layoutId="settings-row" transition={SPRING} className="absolute inset-0 hidden rounded-[16px] bg-primary md:block" />}
                <span
                  className={`relative flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-primary-container text-primary ${on ? "md:bg-on-primary/20 md:text-on-primary" : ""}`}
                >
                  <Icon name={x.icon} className="text-[20px]" />
                </span>
                <span className={`relative min-w-0 flex-1 truncate ${on ? "md:font-semibold md:text-on-primary" : ""}`}>{t(x.label)}</span>
                <Icon name="chevron_right" className={`relative text-[20px] md:hidden text-on-surface-variant`} />
              </motion.button>
            );
          })}
        </div>
      </section>
      <div className={`md:col-start-1 md:row-start-4 md:block ${open ? "hidden" : ""}`}>
        <SignOutButton />
      </div>

      <section className={`min-w-0 flex-col gap-3 rounded-[24px] bg-card p-3 md:col-start-2 md:row-span-4 md:row-start-1 md:flex md:min-h-0 md:p-4 ${open ? "flex" : "hidden"}`}>
        <div className="flex shrink-0 items-center gap-2 px-2 py-1 md:px-4 md:pt-3">
          <IconButton onClick={() => go(null)} aria-label={t("Kembali")} className="md:hidden">
            <Icon name="arrow_back" className="text-[20px]" />
          </IconButton>
          <h1 className="text-[22px] leading-tight font-bold tracking-[-0.02em] md:text-[28px]">{t(current.label)}</h1>
        </div>
        <motion.div key={current.id} {...enter} role="tabpanel" className="px-2 pb-2 md:min-h-0 md:flex-1 md:overflow-y-auto md:px-4 md:pb-4">
          {panes[current.id]}
        </motion.div>
      </section>
    </>
  );
}
