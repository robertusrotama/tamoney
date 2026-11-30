import { searchBrandLogos } from "@/lib/brand-logo";
import { createClient } from "@/lib/supabase/server";

/** GET /api/brand-logo?q=netflix — searches commercial brand SVG logos via Iconify. */
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return Response.json({ error: "Belum masuk" }, { status: 401 });

  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  if (!q) return Response.json({ logos: [] });

  const logos = await searchBrandLogos(q);
  return Response.json(
    { logos },
    { headers: { "cache-control": "private, max-age=3600" } },
  );
}
