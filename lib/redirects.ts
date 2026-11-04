/** `to` plus the old page's query string; `extra` params come first and win over the same key in `sp`. */
export function redirectUrl(to: string, sp: Record<string, string | string[] | undefined>, extra: Record<string, string> = {}): string {
  const qs = new URLSearchParams(extra);
  for (const [k, v] of Object.entries(sp)) {
    if (v === undefined || k in extra) continue;
    for (const one of Array.isArray(v) ? v : [v]) qs.append(k, one);
  }
  const s = qs.toString();
  return s ? `${to}?${s}` : to;
}
