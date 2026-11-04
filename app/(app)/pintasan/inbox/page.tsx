import type { Metadata } from "next";
import { InboxList, type InboxItem } from "@/components/pintasan/InboxList";
import { getCategories, getWallets } from "@/lib/queries";
import { getT } from "@/lib/i18n-server";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Perlu ditinjau · TaMoney" };

export default async function InboxPage() {
  const { supabase } = await requireUser();
  const [{ data }, wallets, categories, t] = await Promise.all([
    supabase
      .from("bank_inbox")
      .select("id,sender,raw_text,parsed,kind,amount,merchant,occurred_at,wallet_id,maybe_transfer")
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
    getWallets(supabase),
    getCategories(supabase),
    getT(),
  ]);
  const items: InboxItem[] = (data ?? []).map((r) => ({ ...r, amount: r.amount === null ? null : Number(r.amount) }));

  return (
    <div className="max-w-3xl space-y-6">
      <div className="px-1">
        <h1 className="large-title">{t("Perlu ditinjau")}</h1>
        <p className="text-[15px] text-on-surface-variant">{t("Transaksi dari email bank yang belum pasti kategorinya. Simpan sekali, berikutnya otomatis.")}</p>
      </div>
      <InboxList items={items} wallets={wallets.map((w) => ({ id: w.id, name: w.name }))} categories={categories} />
    </div>
  );
}
