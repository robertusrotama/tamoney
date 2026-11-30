import type { CSSProperties } from "react";
import type { WalletType } from "@/lib/types";

// Plain module (not "use client") so server pages can read these values.
export const WALLET_ICON: Record<WalletType, string> = {
  cash: "payments",
  bank: "account_balance",
  ewallet: "smartphone",
  credit: "credit_card",
  paylater: "schedule",
  investment: "trending_up",
  stock: "show_chart",
  other: "wallet",
};

/** Card colors: Apple system hues as a light→deep gradient. Keys are stored in wallets.color. */
export const CARD_COLORS = {
  blue: ["#0a84ff", "#0040dd", "Biru"],
  indigo: ["#5e5ce6", "#3634a3", "Indigo"],
  purple: ["#bf5af2", "#8944ab", "Ungu"],
  pink: ["#ff375f", "#c2185b", "Merah muda"],
  red: ["#ff453a", "#b3261e", "Merah"],
  orange: ["#ff9f0a", "#c93400", "Oranye"],
  yellow: ["#ffd60a", "#e8a400", "Kuning"],
  green: ["#30d158", "#0b8a3a", "Hijau"],
  teal: ["#40c8e0", "#0a7d91", "Toska"],
  graphite: ["#8e8e93", "#3a3a3c", "Grafit"],
} as const;
export type CardColor = keyof typeof CARD_COLORS;

const DEFAULT_COLOR: Record<WalletType, CardColor> = { bank: "blue", ewallet: "green", credit: "indigo", paylater: "teal", investment: "purple", stock: "teal", cash: "orange", other: "graphite" };

const svg = (body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' ${body}</svg>`)}")`;

/** Background graphics layered over the color (stored in wallets.pattern). White at low alpha reads on every hue. */
export const CARD_PATTERNS = {
  plain: { label: "Polos", layer: "none" },
  mesh: {
    label: "Mesh",
    layer:
      "radial-gradient(60% 80% at 85% 10%, rgb(255 255 255 / 0.35), transparent 70%), radial-gradient(70% 90% at 10% 100%, rgb(0 0 0 / 0.28), transparent 70%), radial-gradient(40% 60% at 40% 40%, rgb(255 255 255 / 0.12), transparent 70%)",
  },
  lines: { label: "Garis", layer: "repeating-linear-gradient(135deg, rgb(255 255 255 / 0.09) 0 2px, transparent 2px 14px)" },
  waves: {
    label: "Gelombang",
    layer: svg(
      "viewBox='0 0 400 250' preserveAspectRatio='none'><path d='M0 170 C 90 120 170 230 260 170 S 380 110 400 140 V250 H0Z' fill='white' fill-opacity='0.14'/><path d='M0 200 C 110 160 200 250 290 205 S 380 170 400 190 V250 H0Z' fill='white' fill-opacity='0.12'/>",
    ),
  },
  rings: { label: "Cincin", layer: "repeating-radial-gradient(circle at 105% -10%, rgb(255 255 255 / 0.1) 0 1.5px, transparent 1.5px 22px)" },
} as const;

/** Full card artworks (Figma: CD - Cards Design), public/cards/<key>.svg. They bring their own colours, so the card colour is ignored;
 *  `base` fills the corners the artwork leaves (its own rounded edge). */
export const CARD_ART = {
  violet: { label: "Ombak", base: "#5b3fd1" },
  magenta: { label: "Neon", base: "#b0215a" },
  emerald: { label: "Zamrud", base: "#1f8a6a" },
  sky: { label: "Langit", base: "#3a7fd6" },
  fluid: { label: "Cair", base: "#f0592a" },
  lagoon: { label: "Laguna", base: "#2a8fb8" },
} as const;
export type CardArt = keyof typeof CARD_ART;
const isArt = (p?: string | null): p is CardArt => !!p && p in CARD_ART;

/** Every motif the form offers: the overlay patterns, then the artworks. */
export const MOTIFS: { key: CardPattern | CardArt; label: string }[] = [
  ...(Object.keys(CARD_PATTERNS) as CardPattern[]).map((key) => ({ key, label: CARD_PATTERNS[key].label })),
  ...(Object.keys(CARD_ART) as CardArt[]).map((key) => ({ key, label: CARD_ART[key].label })),
];
export type CardPattern = keyof typeof CARD_PATTERNS;

/** Card face background for a wallet (null color/pattern fall back to the type default, plain). */
export function cardStyle(w: { type: WalletType; color?: string | null; pattern?: string | null }): CSSProperties {
  if (isArt(w.pattern))
    return { backgroundColor: CARD_ART[w.pattern].base, backgroundImage: `url(/cards/${w.pattern}.svg)`, backgroundSize: "cover", backgroundPosition: "center" };
  const [from, to] = CARD_COLORS[(w.color as CardColor) ?? DEFAULT_COLOR[w.type]] ?? CARD_COLORS[DEFAULT_COLOR[w.type]];
  const layer = (CARD_PATTERNS[(w.pattern as CardPattern) ?? "plain"] ?? CARD_PATTERNS.plain).layer;
  return {
    backgroundImage: `${layer === "none" ? "" : `${layer}, `}linear-gradient(145deg, ${from}, ${to})`,
    backgroundSize: "cover",
  };
}

/** Yellow is the one hue where white text fails contrast; it gets dark text. */
export const cardInk = (w: { type: WalletType; color?: string | null; pattern?: string | null }) =>
  w.color === "yellow" && !isArt(w.pattern) ? "text-black" : "text-white";

/** Soft pastel tiles for categories: a flat tint with a deeper icon of the same hue (the tint is translucent, so it also sits well in dark mode). */
const CATEGORY_TINTS = [
  { bg: "rgb(255 59 48 / 0.16)", fg: "#e0443a" },
  { bg: "rgb(255 149 0 / 0.17)", fg: "#d9820a" },
  { bg: "rgb(255 204 0 / 0.22)", fg: "#b8920a" },
  { bg: "rgb(52 199 89 / 0.17)", fg: "#2fa653" },
  { bg: "rgb(48 190 176 / 0.18)", fg: "#1f9a8e" },
  { bg: "rgb(10 132 255 / 0.15)", fg: "#2a7fe0" },
  { bg: "rgb(94 92 230 / 0.15)", fg: "#5e5ce6" },
  { bg: "rgb(175 82 222 / 0.16)", fg: "#a050d0" },
  { bg: "rgb(255 55 95 / 0.15)", fg: "#e0436a" },
] as const;

/** A stable colour per category (from its icon), so each one is recognisable at a glance. */
export function categoryTint(icon: string) {
  let h = 0;
  for (const ch of icon) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CATEGORY_TINTS[h % CATEGORY_TINTS.length];
}
