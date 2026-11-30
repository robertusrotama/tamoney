"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useRef } from "react";
import { useT } from "@/components/I18n";
import { Avatar, type Profile } from "@/components/ui/Avatar";
import { useConfirm } from "@/components/ui/Confirm";
import { Icon } from "@/components/ui/Icon";
import { signOut } from "@/lib/actions/auth";
import { HeaderPanel } from "./HeaderPanel";

const item =
  "flex h-11 w-full items-center gap-3 rounded-[12px] px-3 text-[15px] font-medium hover:bg-surface-dim focus-visible:bg-surface-dim focus-visible:outline-none";

/** Top-right desktop account menu: circular avatar trigger opening Pengaturan & Keluar in a glass dropdown. */
export function AccountMenu({ profile }: { profile: Profile }) {
  const t = useT();
  const [confirm, dialog] = useConfirm();
  const formRef = useRef<HTMLFormElement>(null);
  const label = t("Akun {name}", { name: profile.display_name });

  const logout = async (close: () => void) => {
    close();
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

  return (
    <>
      {dialog}
      <form ref={formRef} action={signOut} className="hidden">
        <button type="submit" tabIndex={-1} />
      </form>
      <HeaderPanel
        label={label}
        width={240}
        trigger={(open, toggle) => (
          <motion.button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            aria-label={label}
            whileTap={{ scale: 0.94 }}
            className="flex shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            <Avatar profile={profile} size={36} />
          </motion.button>
        )}
      >
        {(close) => (
          <div className="p-2">
            <div className="border-b border-outline px-3 pt-1.5 pb-2.5">
              <p className="font-display truncate text-[15px] leading-tight">{profile.display_name}</p>
            </div>
            <div className="mt-1.5 space-y-0.5">
              <Link href="/pengaturan" onClick={close} className={item}>
                <Icon name="settings" className="text-[20px] text-primary" /> {t("Pengaturan")}
              </Link>
              <button type="button" onClick={() => void logout(close)} className={`${item} text-negative`}>
                <Icon name="logout" className="text-[20px]" /> {t("Keluar")}
              </button>
            </div>
          </div>
        )}
      </HeaderPanel>
    </>
  );
}
