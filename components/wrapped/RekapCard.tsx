"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useLocale, useT } from "@/components/I18n";
import { CatPet } from "@/components/pet/CatPet";
import { Icon } from "@/components/ui/Icon";

/** Ringkasan entry to the monthly rekap (Wrapped): last month, with the pokeable 3D lucky cat. */
export function RekapCard({ month }: { month: string }) {
  const t = useT();
  const locale = useLocale();
  const name = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
  return (
    <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.985 }} transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}>
      <Link
        href={`/rekap?bulan=${month}`}
        // colors inline (not arbitrary Tailwind classes): the card must never fall back to plain black
        style={{ background: "linear-gradient(135deg, #101436 0%, #1b2a6b 45%, #0b5f3c 100%)", boxShadow: "0 24px 48px -20px rgb(10 40 120 / 0.65)" }}
        className="relative flex items-center gap-4 overflow-hidden rounded-[24px] py-4 pr-3 pl-5 text-white"
      >
        {/* soft glows behind the scene */}
        <span aria-hidden className="absolute -top-16 -right-10 size-56 rounded-full blur-3xl" style={{ background: "rgb(94 92 230 / 0.45)" }} />
        <span aria-hidden className="absolute -bottom-20 left-1/3 size-48 rounded-full blur-3xl" style={{ background: "rgb(48 209 88 / 0.3)" }} />

        <div className="relative min-w-0 flex-1">
          <p className="text-[12px] font-semibold tracking-[0.08em] text-white/70 uppercase">{t("Rekap TaMoney")}</p>
          <p className="mt-1 text-[22px] leading-tight font-extrabold tracking-[-0.02em]">{t("Rekap {month} sudah siap", { month: name })}</p>
          <p className="mt-1 text-[14px] text-white/75">{t("Lihat ke mana uangmu pergi")}</p>
          <span
            className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[14px] font-bold"
            style={{ background: "#fff", color: "#101436" }}
          >
            <Icon name="sports_esports" className="text-[14px]" /> {t("Putar")}
          </span>
        </div>
        {/* the TaMoney lucky cat, pokeable (a poke doesn't open the rekap) */}
        <CatPet className="-my-2 h-[150px] w-[150px] shrink-0" />
      </Link>
    </motion.div>
  );
}
