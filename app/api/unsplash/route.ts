import { createClient } from "@/lib/supabase/server";
import { searchUnsplash } from "@/lib/unsplash";

/** GET /api/unsplash?q=japan&per_page=8 — server-side proxy so UNSPLASH_ACCESS_KEY never leaves the server. */
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return Response.json({ error: "Belum masuk" }, { status: 401 });

  const sp = new URL(request.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 80);
  if (!q) return Response.json({ photos: [] });

  const perPage = Number(sp.get("per_page") ?? 8) || 8;
  const photos = await searchUnsplash(q, perPage);
  return Response.json(
    { photos },
    { headers: { "cache-control": "private, max-age=3600" } },
  );
}
