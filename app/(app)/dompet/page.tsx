import type { Metadata } from "next";
import { DompetView } from "@/components/wallets/DompetView";
import { addDays, isoRange } from "@/lib/period";
import { getCardNetworks, getCategories, getTransactionsBetween, getWallets } from "@/lib/queries";
import { todayWib } from "@/lib/reports";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Dompet · TaMoney" };

const DAYS = 60; // history loaded for the transactions under the open card

export default async function DompetPage() {
  const { supabase } = await requireUser();
  const { start, end } = isoRange(addDays(todayWib(), -DAYS), todayWib());
  const [all, categories, txs, networks] = await Promise.all([
    getWallets(supabase, true),
    getCategories(supabase),
    getTransactionsBetween(supabase, start, end),
    getCardNetworks(supabase),
  ]);
  const active = all.filter((w) => !w.archived_at);

  return (
    <DompetView
      wallets={active}
      archived={all.filter((w) => w.archived_at)}
      allWallets={all}
      categories={categories}
      txs={txs}
      networks={networks}
    />
  );
}
