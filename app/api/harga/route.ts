import { isMarketOpen } from "@/lib/market-hours";
import { SYMBOL_RE } from "@/lib/portfolio";
import { fetchQuotes } from "@/lib/stock-price";
import { createClient } from "@/lib/supabase/server";

/** GET /api/harga?s=BBCA,TLKM — latest prices for the signed-in user's Dompet; also keeps their holdings' last_price fresh. */
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return Response.json({ error: "Belum masuk" }, { status: 401 });

  const symbols = [...new Set((new URL(request.url).searchParams.get("s") ?? "").split(",").map((s) => s.trim().toUpperCase()))].filter((s) => SYMBOL_RE.test(s));
  if (symbols.length === 0) return Response.json({ error: "Kode saham tidak valid" }, { status: 400 });

  const quotes = await fetchQuotes(symbols);
  // RLS scopes the update to this user's own holdings; a failed write just means the stored price stays a bit older.
  await Promise.all(
    Object.entries(quotes).map(([symbol, q]) =>
      supabase.from("holdings").update({ last_price: q.price, last_price_at: q.at }).eq("symbol", symbol).or(`last_price.is.null,last_price.neq.${q.price}`),
    ),
  );
  return Response.json({ quotes, open: isMarketOpen() }, { headers: { "cache-control": "no-store" } });
}
