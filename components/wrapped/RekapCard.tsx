"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useLocale, useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";

type Face = { top: string; left: string; right: string };

/** One isometric bar: front-bottom corner at (x, y), half-width w, height h. */
function Bar({ x, y, w, h, c }: { x: number; y: number; w: number; h: number; c: Face }) {
  const p = (pts: [number, number][]) => pts.map(([a, b]) => `${a},${b}`).join(" ");
  return (
    <g>
      <polygon
        points={p([
          [x, y],
          [x - w, y - w / 2],
          [x - w, y - w / 2 - h],
          [x, y - h],
        ])}
        fill={c.left}
      />
      <polygon
        points={p([
          [x, y],
          [x + w, y - w / 2],
          [x + w, y - w / 2 - h],
          [x, y - h],
        ])}
        fill={c.right}
      />
      <polygon
        points={p([
          [x, y - h],
          [x - w, y - w / 2 - h],
          [x, y - w - h],
          [x + w, y - w / 2 - h],
        ])}
        fill={c.top}
      />
    </g>
  );
}

const GREEN: Face = { top: "#7cf0a5", left: "#30d158", right: "#14904a" };
const BLUE: Face = { top: "#8cc7ff", left: "#0a84ff", right: "#0053b3" };
const PURPLE: Face = { top: "#c4c3ff", left: "#7d7aff", right: "#4b48c9" };

/** Simple 3D scene: a rising isometric bar chart, a gold coin floating above it, a couple of sparkles. */
function Illustration() {
  return (
    <svg viewBox="0 0 170 140" className="h-[132px] w-[160px] shrink-0 drop-shadow-[0_18px_24px_rgb(0_0_0/0.35)]" aria-hidden>
      <defs>
        <radialGradient id="rk-shadow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#000" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rk-coin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff3a8" />
          <stop offset="45%" stopColor="#ffd60a" />
          <stop offset="100%" stopColor="#c98a00" />
        </linearGradient>
        <linearGradient id="rk-coin-edge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e0a800" />
          <stop offset="100%" stopColor="#8a5a00" />
        </linearGradient>
      </defs>

      <ellipse cx="78" cy="128" rx="62" ry="9" fill="url(#rk-shadow)" />
      <Bar x={38} y={124} w={17} h={34} c={PURPLE} />
      <Bar x={78} y={124} w={17} h={58} c={BLUE} />
      <Bar x={118} y={124} w={17} h={84} c={GREEN} />

      {/* coin: thick edge + face, bobbing above the tallest bar */}
      <motion.g animate={{ y: [0, -7, 0] }} transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}>
        <ellipse cx="128" cy="30" rx="19" ry="19" fill="url(#rk-coin-edge)" transform="translate(4 3)" />
        <circle cx="128" cy="30" r="19" fill="url(#rk-coin)" />
        <circle cx="128" cy="30" r="13.5" fill="none" stroke="#fff6bf" strokeOpacity="0.8" strokeWidth="1.5" />
        <text x="128" y="35" textAnchor="middle" fontSize="13" fontWeight="800" fill="#8a5a00">
          Rp
        </text>
      </motion.g>

      {/* sparkles */}
      {[
        [30, 30, 7],
        [70, 14, 5],
      ].map(([x, y, r], i) => (
        <motion.path
          key={i}
          d={`M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z`}
          fill="#fff"
          animate={{ opacity: [0.35, 1, 0.35], scale: [0.85, 1.1, 0.85] }}
          style={{ transformOrigin: `${x}px ${y}px` }}
          transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8, ease: "easeInOut" }}
        />
      ))}
    </svg>
  );
}

/** Ringkasan entry to the monthly rekap (Wrapped): last month, with a small 3D illustration. */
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
        <div className="relative">
          <Illustration />
        </div>
      </Link>
    </motion.div>
  );
}
