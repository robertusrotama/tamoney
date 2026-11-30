/** Commercial brand SVG logo search via Iconify's public `logos` (full-color) and `simple-icons` collections. */

export const ICONIFY_ORIGIN = "https://api.iconify.design";
const BRAND_LOGO_RE = /^https:\/\/api\.iconify\.design\/(logos|simple-icons)\/[a-z0-9-]+\.svg$/;

export type BrandLogoItem = {
  id: string;
  name: string;
  url: string;
  mono: boolean;
};

export function isBrandLogoUrl(url: string): boolean {
  return BRAND_LOGO_RE.test(url);
}

async function fetchIconSet(query: string, prefix: "logos" | "simple-icons", limit: number): Promise<BrandLogoItem[]> {
  const params = new URLSearchParams({ query, prefix, limit: String(limit) });
  try {
    const res = await fetch(`${ICONIFY_ORIGIN}/search?${params}`, {
      next: { revalidate: 86400 },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { icons?: string[] };
    return (data.icons ?? [])
      .map((id) => {
        const [set, slug] = id.split(":");
        if ((set !== "logos" && set !== "simple-icons") || !slug) return null;
        const url = `${ICONIFY_ORIGIN}/${set}/${slug}.svg`;
        if (!isBrandLogoUrl(url)) return null;
        return {
          id,
          name: slug.replace(/-/g, " "),
          url,
          mono: set === "simple-icons",
        };
      })
      .filter((x): x is BrandLogoItem => x !== null);
  } catch {
    return [];
  }
}

/** Searches full-color `logos` first, then `simple-icons`, returning real SVG URLs. */
export async function searchBrandLogos(query: string): Promise<BrandLogoItem[]> {
  const q = query.trim();
  if (!q) return [];
  const [colorLogos, monoLogos] = await Promise.all([
    fetchIconSet(q, "logos", 8),
    fetchIconSet(q, "simple-icons", 8),
  ]);
  const seen = new Set<string>();
  const out: BrandLogoItem[] = [];
  for (const item of [...colorLogos, ...monoLogos]) {
    if (seen.has(item.url)) continue;
    seen.add(item.url);
    out.push(item);
  }
  return out;
}
