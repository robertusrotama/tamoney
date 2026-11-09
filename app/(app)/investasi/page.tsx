import type { Metadata } from "next";
import { DompetView } from "@/components/wallets/DompetView";
import { addDays, isoRange } from "@/lib/period";
import { getCategories, getHoldings, getTransactionsBetween, getWallets } from "@/lib/queries";
import { todayWib } from "@/lib/reports";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Investasi · TaMoney" };

const DAYS = 60; // history loaded for the transactions under the open card

/** Investasi: the passive and active investment wallets, with the stock portfolio of an active one. Same layout as Dompet. */
export default async function InvestasiPage() {
  const { supabase } = await requireUser();
  const { start, end } = isoRange(addDays(todayWib(), -DAYS), todayWib());
  const [all, categories, txs, holdings] = await Promise.all([
    getWallets(supabase, true),
    getCategories(supabase),
    getTransactionsBetween(supabase, start, end),
    getHoldings(supabase),
  ]);

  return (
    <DompetView
      scope="investasi"
      wallets={all.filter((w) => !w.archived_at)}
      archived={all.filter((w) => w.archived_at)}
      allWallets={all}
      categories={categories}
      txs={txs}
      networks={{}}
      holdings={holdings}
    />
  );
}
