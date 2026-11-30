/** Shared Unsplash search helper (server-only for API calls; URL/query helpers are safe anywhere). */

export const UNSPLASH_IMAGE_PREFIX = "https://images.unsplash.com/";

export type UnsplashPhoto = {
  id: string;
  url: string;
  thumb: string;
  alt: string;
  author: string;
  authorUrl: string;
};

/** Default English keywords per goal icon, used as fallback when a goal name yields no Unsplash hits. */
export const GOAL_ICON_QUERY: Record<string, string> = {
  savings: "minimalist calm nature landscape",
  health_and_safety: "peaceful green forest nature",
  flight: "scenic travel coast mountains",
  home: "modern cozy house architecture",
  directions_car: "car scenic coastal road",
  school: "university library study desk",
  trending_up: "modern city skyline sunset",
  laptop_mac: "minimalist laptop desk workspace",
  favorite: "romantic sunset ocean beach",
  celebration: "warm celebration evening lights",
  child_care: "warm cozy family home",
  phone_iphone: "minimalist smartphone workspace",
};

export function isUnsplashUrl(url: string): boolean {
  if (!url.startsWith(UNSPLASH_IMAGE_PREFIX)) return false;
  try {
    return new URL(url).origin === "https://images.unsplash.com";
  } catch {
    return false;
  }
}

type RawUnsplashPhoto = {
  id: string;
  alt_description: string | null;
  description: string | null;
  urls: { regular: string; small: string };
  user: { name: string; links: { html: string } };
};

/** Search real photos on Unsplash. Returns [] when key is unset or the upstream request fails. */
export async function searchUnsplash(query: string, perPage = 8): Promise<UnsplashPhoto[]> {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  const q = query.trim();
  if (!key || !q) return [];

  const params = new URLSearchParams({
    query: q,
    per_page: String(Math.min(12, Math.max(1, perPage))),
    orientation: "landscape",
    content_filter: "high",
  });

  try {
    const res = await fetch(`https://api.unsplash.com/search/photos?${params}`, {
      headers: {
        Authorization: `Client-ID ${key}`,
        "Accept-Version": "v1",
      },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: RawUnsplashPhoto[] };
    return (data.results ?? [])
      .filter((p) => isUnsplashUrl(p.urls?.regular ?? ""))
      .map((p) => ({
        id: p.id,
        url: p.urls.regular,
        thumb: p.urls.small,
        alt: p.alt_description || p.description || q,
        author: p.user?.name ?? "Unsplash",
        authorUrl: p.user?.links?.html ?? "https://unsplash.com",
      }));
  } catch {
    return [];
  }
}
