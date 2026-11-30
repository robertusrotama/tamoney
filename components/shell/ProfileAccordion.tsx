"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import { useT } from "@/components/I18n";
import { useConfirm } from "@/components/ui/Confirm";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { BalanceEye } from "@/components/ui/Privacy";
import { signOut } from "@/lib/actions/auth";
import { BellButton, NoticePanel, useNotices, type Props as NoticeProps } from "./Notifications";

const SPRING = { type: "spring", bounce: 0, duration: 0.4 } as const;
const item = "flex h-12 w-full items-center gap-3 rounded-[12px] px-3 text-[17px] hover:bg-surface-dim focus-visible:bg-surface-dim focus-visible:outline-none";

/**
 * The profile card as an accordion: the photo or the chevron opens Pengaturan and Keluar, the bell opens the notifications,
 * both right under the card (no popup, phone and desktop alike); one panel at a time. The card is always the slim row (small photo, name, total).
 */
export function ProfileAccordion({
  name,
  balance,
  avatar,
  notices,
}: {
  name: string;
  balance: number;
  avatar: ReactNode;
  notices: NoticeProps;
}) {
  const t = useT();
  const [panel, setPanel] = useState<"account" | "notices" | null>(null);
  const open = panel === "account";
  const { visible, count, dismiss } = useNotices(notices.notices);
  const [confirm, dialog] = useConfirm();
  const formRef = useRef<HTMLFormElement>(null);
  const toggle = () => setPanel((p) => (p === "account" ? null : "account"));
  const logout = async () => {
    if (
      await confirm({
        title: t("Keluar dari TaMoney?"),
        message: t("Kamu perlu masuk lagi untuk melihat data kamu."),
        confirmLabel: t("Keluar"),
        destructive: true,
      })
    )
      formRef.current?.requestSubmit();
  };
  const label = t("Akun {name}", { name });

  return (
    <section className="rounded-[24px] bg-card">
      {dialog}
      <div className="flex items-center gap-3 p-3">
        <motion.button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-label={label}
          whileTap={{ scale: 0.94 }}
          className="flex shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          {avatar}
        </motion.button>
        <div className="min-w-0 flex-1">
          <h1 className="font-display truncate text-[16px] leading-tight">{name}</h1>
          <p className="sr-only">{t("Saldo total")}</p>
          <Money value={balance} sensitive className="block text-[13px] leading-tight tracking-[-0.01em] whitespace-nowrap text-on-surface-variant" />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <BalanceEye className="text-on-surface-variant hover:bg-surface-dim" />
          <BellButton count={count} open={panel === "notices"} onClick={() => setPanel((p) => (p === "notices" ? null : "notices"))} />
          <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            aria-label={label}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-dim focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            <motion.span animate={{ rotate: open ? 180 : 0 }} transition={SPRING} className="flex">
              <Icon name="expand_more" className="text-[22px]" />
            </motion.span>
          </button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {panel && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={SPRING}
            className="overflow-hidden"
          >
            {panel === "account" ? (
              <div className="border-t border-outline p-2">
                <Link href="/pengaturan" className={item}>
                  <Icon name="settings" className="text-[22px] text-primary" /> {t("Pengaturan")}
                </Link>
                <form ref={formRef} action={signOut} className="hidden">
                  <button type="submit" tabIndex={-1} />
                </form>
                <button type="button" onClick={logout} className={`${item} text-negative`}>
                  <Icon name="logout" className="text-[22px]" /> {t("Keluar")}
                </button>
              </div>
            ) : (
              <div className="max-h-[50vh] overflow-y-auto border-t border-outline">
                <NoticePanel {...notices} visible={visible} dismiss={dismiss} onNavigate={() => setPanel(null)} />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/** Desktop left-column balance card: total balance + privacy eye (profile & bell now live in the top-right header). */
export function BalanceCard({ balance }: { balance: number }) {
  const t = useT();
  return (
    <section className="flex items-center justify-between gap-3 rounded-[24px] bg-card px-5 py-4">
      <div className="min-w-0">
        <p className="text-[13px] text-on-surface-variant">{t("Saldo total")}</p>
        <Money value={balance} sensitive className="font-display mt-0.5 block text-[26px] leading-tight tracking-[-0.02em] whitespace-nowrap" />
      </div>
      <BalanceEye className="text-on-surface-variant hover:bg-surface-dim" />
    </section>
  );
}
