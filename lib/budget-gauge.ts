export const GAUGE_CX = 120;
export const GAUGE_CY = 112;
export const GAUGE_R = 96;
export const GAUGE_STROKE = 8;

export type GaugeInput = {
  id: string;
  name: string;
  used: number;
  color: string;
};

export type GaugeSegment = {
  id: string | null;
  name: string;
  used: number;
  color: string;
  startDeg: number;
  endDeg: number;
  path: string;
};

const polar = (cx: number, cy: number, r: number, deg: number) => {
  const rad = (deg * Math.PI) / 180;
  return `${(cx + r * Math.cos(rad)).toFixed(2)} ${(cy + r * Math.sin(rad)).toFixed(2)}`;
};

/** 180° arc path from `startDeg` to `endDeg` (-180 = left, -90 = top, 0 = right). */
export function arcPath(startDeg: number, endDeg: number, cx = GAUGE_CX, cy = GAUGE_CY, r = GAUGE_R): string {
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${polar(cx, cy, r, startDeg)} A ${r} ${r} 0 ${large} 1 ${polar(cx, cy, r, endDeg)}`;
}

/**
 * Group spending pos into up to 5 segments (top 4 + "Lainnya" when >5 have spending)
 * and lay them out along a 180° semi-circle with clean rounded-cap gaps.
 */
export function buildGaugeSegments(
  items: GaugeInput[],
  othersLabel = "Lainnya",
  othersColor = "#8e8e93",
): GaugeSegment[] {
  const positive = items
    .map((item, idx) => ({ ...item, used: Math.max(0, item.used), idx }))
    .filter((item) => item.used > 0)
    .sort((a, b) => b.used - a.used || a.idx - b.idx);

  if (positive.length === 0) return [];

  const grouped: { id: string | null; name: string; used: number; color: string }[] =
    positive.length <= 5
      ? positive.map(({ id, name, used, color }) => ({ id, name, used, color }))
      : [
          ...positive.slice(0, 4).map(({ id, name, used, color }) => ({ id, name, used, color })),
          {
            id: null,
            name: othersLabel,
            used: positive.slice(4).reduce((s, x) => s + x.used, 0),
            color: othersColor,
          },
        ];

  const total = grouped.reduce((s, x) => s + x.used, 0);
  if (total <= 0) return [];

  const n = grouped.length;
  const capDeg = ((GAUGE_STROKE / 2) / GAUGE_R) * (180 / Math.PI);
  const gapDeg = 2.5;
  const avail = Math.max(0, 180 - (2 * n * capDeg + (n - 1) * gapDeg));

  let cur = -180 + capDeg;
  return grouped.map((g) => {
    const span = (g.used / total) * avail;
    const startDeg = cur;
    const endDeg = cur + span;
    cur = endDeg + 2 * capDeg + gapDeg;
    return {
      ...g,
      startDeg,
      endDeg,
      path: arcPath(startDeg, endDeg),
    };
  });
}

/** Number of filled vertical ticks out of `total` for a percentage (0–100+). */
export function filledTicks(pct: number, total = 36): number {
  if (pct <= 0) return 0;
  return Math.max(1, Math.min(total, Math.round((Math.min(100, pct) / 100) * total)));
}
