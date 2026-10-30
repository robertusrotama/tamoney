"use client";

import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useLocale, useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { formatRupiah } from "@/lib/money";
import type { Wrapped } from "@/lib/wrapped";

const SLIDE_MS = 6000;

// One mood per slide, Spotify Wrapped style: loud gradients, white type.
const BG = [
  "linear-gradient(160deg, #1db954 0%, #0b6b3a 55%, #04220f 100%)",
  "linear-gradient(160deg, #0a84ff 0%, #5e5ce6 60%, #1c1440 100%)",
  "linear-gradient(160deg, #ff9f0a 0%, #ff375f 60%, #3d0a1a 100%)",
  "linear-gradient(160deg, #bf5af2 0%, #ff375f 55%, #2a0a33 100%)",
  "linear-gradient(160deg, #40c8e0 0%, #0a84ff 55%, #061a3a 100%)",
  "linear-gradient(160deg, #ffd60a 0%, #ff9f0a 50%, #3a2200 100%)",
  "linear-gradient(160deg, #30d158 0%, #0a84ff 50%, #1c1c1e 100%)",
];

/** Rupiah counting up from 0 when the slide appears. */
function CountUp({ value, className = "" }: { value: number; className?: string }) {
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => formatRupiah(Math.round(v)));
  useEffect(() => {
    const c = animate(mv, value, { duration: 1.4, ease: [0.16, 1, 0.3, 1] });
    return () => c.stop();
  }, [mv, value]);
  return <motion.span className={`tabular-nums ${className}`}>{text}</motion.span>;
}

/** Children rise in one after another. */
function Rise({ i = 0, children, className = "" }: { i?: number; children: ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", bounce: 0, duration: 0.7, delay: 0.15 + i * 0.18 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const kicker = "text-[15px] font-semibold tracking-[0.08em] text-white/75 uppercase";
const huge = "block text-[clamp(2.6rem,9vw,4.5rem)] leading-[1.02] font-black tracking-[-0.04em]";
const big = "text-[clamp(1.9rem,6vw,2.75rem)] leading-tight font-extrabold tracking-[-0.03em]";

/**
 * Rekap bulanan as full-screen stories: tap right / → for next, left / ← for back, auto-advances,
 * Esc or × closes. The last slide sums it all up and offers other months.
 */
export function WrappedStory({ data, months }: { data: Wrapped; months: string[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  // Menus stay cached for a while (staleTimes); the rekap always recounts from the latest data when opened.
  useEffect(() => router.refresh(), [router]);
  const monthName = (ym: string, opts: Intl.DateTimeFormatOptions = { month: "long", year: "numeric" }) =>
    new Intl.DateTimeFormat(locale, { ...opts, timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));
  const dayName = (d: string) =>
    new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const pct = (x: number) => `${Math.round(Math.abs(x) * 100)}%`;
  const month = monthName(data.month);
  const [y, m] = data.month.split("-").map(Number);
  const prevMonth = monthName(new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7), { month: "long" });

  const empty = data.txCount === 0;
  const slides: ReactNode[] = empty
    ? []
    : [
        <>
          <Rise>
            <p className={kicker}>{t("Rekap TaMoney")}</p>
          </Rise>
          <Rise i={1}>
            <h1 className={huge}>{month}</h1>
          </Rise>
          <Rise i={2}>
            <p className="mt-4 text-[20px] font-medium text-white/85">{t("Yuk lihat ke mana uangmu pergi bulan ini.")}</p>
          </Rise>
        </>,
        <>
          <Rise>
            <p className={kicker}>{t("Uang masuk")}</p>
            <CountUp value={data.income} className={huge} />
          </Rise>
          <Rise i={2} className="mt-8">
            <p className={kicker}>{t("Uang keluar")}</p>
            <CountUp value={data.expense} className={huge} />
          </Rise>
          <Rise i={4} className="mt-8">
            <p className="text-[20px] font-medium text-white/85">{t("dari {n} transaksi", { n: data.txCount })}</p>
          </Rise>
        </>,
        data.saved >= 0 ? (
          <>
            <Rise>
              <p className={kicker}>{t("Kamu berhasil nabung")}</p>
            </Rise>
            <Rise i={1}>
              <CountUp value={data.saved} className={huge} />
            </Rise>
            {data.savedRate !== null && (
              <Rise i={2}>
                <p className="mt-4 text-[20px] font-medium text-white/85">{t("{x} dari pemasukanmu tidak terpakai. Mantap!", { x: pct(data.savedRate) })}</p>
              </Rise>
            )}
          </>
        ) : (
          <>
            <Rise>
              <p className={kicker}>{t("Bulan ini tekor")}</p>
            </Rise>
            <Rise i={1}>
              <CountUp value={-data.saved} className={huge} />
            </Rise>
            <Rise i={2}>
              <p className="mt-4 text-[20px] font-medium text-white/85">{t("Pengeluaran lebih besar dari pemasukan. Bulan depan pasti bisa!")}</p>
            </Rise>
          </>
        ),
        data.top.length ? (
          <>
            <Rise>
              <p className={kicker}>{t("Kategori paling boros")}</p>
            </Rise>
            <Rise i={1}>
              <h2 className={huge}>{data.top[0].name}</h2>
            </Rise>
            <Rise i={2}>
              <p className="mt-3 text-[22px] font-semibold">
                <CountUp value={data.top[0].amount} /> · {t("{x} dari pengeluaran", { x: pct(data.top[0].share) })}
              </p>
            </Rise>
            {data.top.length > 1 && (
              <Rise i={3} className="mt-10 space-y-3">
                {data.top.slice(1).map((c, i) => (
                  <div key={c.name} className="flex items-baseline justify-between gap-4 border-t border-white/25 pt-3 text-[19px]">
                    <span className="font-semibold">
                      <span className="mr-3 text-white/60 tabular-nums">#{i + 2}</span>
                      {c.name}
                    </span>
                    <span className="font-medium tabular-nums">{formatRupiah(c.amount)}</span>
                  </div>
                ))}
              </Rise>
            )}
          </>
        ) : null,
        data.expenseDelta !== null ? (
          <>
            <Rise>
              <p className={kicker}>{t("Dibanding {month}", { month: prevMonth })}</p>
            </Rise>
            <Rise i={1}>
              <p className={huge}>
                <Icon name={data.expenseDelta > 0 ? "north_east" : "south_west"} className="mr-2 inline align-[-0.08em] text-[0.8em]" />
                {pct(data.expenseDelta)}
              </p>
            </Rise>
            <Rise i={2}>
              <p className="mt-4 text-[20px] font-medium text-white/85">
                {data.expenseDelta > 0
                  ? t("Pengeluaranmu naik dari {from} jadi {to}.", { from: formatRupiah(data.prevExpense), to: formatRupiah(data.expense) })
                  : t("Pengeluaranmu turun dari {from} jadi {to}. Keren!", { from: formatRupiah(data.prevExpense), to: formatRupiah(data.expense) })}
              </p>
            </Rise>
            {data.biggestRise && (
              <Rise i={3} className="mt-10 rounded-[20px] bg-black/20 p-4">
                <p className="text-[15px] text-white/75">{t("Paling naik")}</p>
                <p className={big}>{data.biggestRise.name}</p>
                <p className="text-[17px] font-medium">+{formatRupiah(data.biggestRise.diff)}</p>
              </Rise>
            )}
          </>
        ) : null,
        <>
          <Rise>
            <p className={kicker}>{t("Fakta seru")}</p>
          </Rise>
          {data.topDay && (
            <Rise i={1} className="mt-6">
              <p className="text-[17px] text-white/80">{t("Hari paling boros")}</p>
              <p className={big}>{dayName(data.topDay.date)}</p>
              <p className="text-[19px] font-semibold tabular-nums">{formatRupiah(data.topDay.amount)}</p>
            </Rise>
          )}
          {data.biggestTx && (
            <Rise i={2} className="mt-6">
              <p className="text-[17px] text-white/80">{t("Belanja terbesar")}</p>
              <p className={big}>{data.biggestTx.label || formatRupiah(data.biggestTx.amount)}</p>
              {data.biggestTx.label && <p className="text-[19px] font-semibold tabular-nums">{formatRupiah(data.biggestTx.amount)}</p>}
            </Rise>
          )}
          <Rise i={3} className="mt-6">
            <p className="text-[17px] text-white/80">{t("Rata-rata per hari")}</p>
            <p className={big}>
              <CountUp value={data.perDay} />
            </p>
          </Rise>
        </>,
      ].filter(Boolean);

  // Last slide: the summary, plus other months.
  const outro = (
    <>
      <Rise>
        <p className={kicker}>{t("Rekap {month}", { month })}</p>
      </Rise>
      {empty ? (
        <Rise i={1}>
          <h1 className={big}>{t("Belum ada transaksi di bulan ini.")}</h1>
        </Rise>
      ) : (
        <Rise i={1} className="grid grid-cols-2 gap-3">
          {[
            [t("Masuk"), formatRupiah(data.income)],
            [t("Keluar"), formatRupiah(data.expense)],
            [data.saved >= 0 ? t("Ditabung") : t("Tekor"), formatRupiah(Math.abs(data.saved))],
            [t("Paling boros"), data.top[0]?.name ?? "—"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-[20px] bg-black/25 p-4">
              <p className="text-[13px] font-semibold tracking-[0.06em] text-white/70 uppercase">{k}</p>
              <p className="mt-1 truncate text-[20px] font-bold tabular-nums">{v}</p>
            </div>
          ))}
        </Rise>
      )}
      <Rise i={2} className="mt-8">
        <p className="mb-2 text-[15px] text-white/75">{t("Lihat bulan lain")}</p>
        <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
          {months.slice(0, 6).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => router.replace(`/rekap?bulan=${m}`)}
              className={`rounded-full px-4 py-2 text-[15px] font-semibold ${m === data.month ? "bg-white text-black" : "bg-white/15 text-white hover:bg-white/25"}`}
            >
              {monthName(m, { month: "short", year: "2-digit" })}
            </button>
          ))}
        </div>
      </Rise>
    </>
  );

  const all = [...slides, outro];
  const [idx, setIdx] = useState(0);
  const last = all.length - 1;
  const go = useCallback((d: number) => setIdx((i) => Math.max(0, Math.min(last, i + d))), [last]);
  const close = useCallback(() => (history.length > 1 ? router.back() : router.push("/")), [router]);

  useEffect(() => {
    if (idx === last) return;
    const id = setTimeout(() => go(1), SLIDE_MS);
    return () => clearTimeout(id);
  }, [idx, last, go]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, close]);

  return (
    <div className="fixed inset-0 z-[95] overflow-hidden bg-black text-white select-none">
      <AnimatePresence initial={false}>
        <motion.div
          key={idx}
          className="absolute inset-0"
          style={{ background: BG[idx % BG.length] }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
        />
      </AnimatePresence>

      {/* tap zones: left third goes back, the rest goes forward */}
      <div
        className="relative mx-auto flex h-full max-w-xl flex-col px-6 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          go(e.clientX - r.left < r.width / 3 ? -1 : 1);
        }}
      >
        <div className="flex gap-1.5">
          {all.map((_, i) => (
            <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
              <motion.div
                key={i === idx ? `on-${idx}` : i < idx ? "done" : "todo"}
                className="h-full origin-left rounded-full bg-white"
                initial={{ scaleX: i < idx ? 1 : 0 }}
                animate={{ scaleX: i <= idx ? 1 : 0 }}
                transition={i === idx && idx !== last ? { duration: SLIDE_MS / 1000, ease: "linear" } : { duration: 0 }}
              />
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <p className="text-[15px] font-bold">TaMoney</p>
          <button
            type="button"
            aria-label={t("Tutup")}
            onClick={(e) => {
              e.stopPropagation();
              close();
            }}
            className="flex size-10 items-center justify-center rounded-full bg-black/20 hover:bg-black/30"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={idx} className="flex flex-1 flex-col justify-center" exit={{ opacity: 0, y: -16, transition: { duration: 0.2 } }}>
            {all[idx]}
          </motion.div>
        </AnimatePresence>

        {idx === last && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIdx(0);
            }}
            className="self-center rounded-full bg-white px-6 py-3 text-[17px] font-bold text-black"
          >
            {t("Putar lagi")}
          </button>
        )}
      </div>
    </div>
  );
}
