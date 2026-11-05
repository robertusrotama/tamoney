import type { Metadata } from "next";
import { InboxList } from "@/components/pintasan/InboxList";
import { getPendingInbox } from "@/lib/inbox";
import { getCategories, getWallets } from "@/lib/queries";
import { getT } from "@/lib/i18n-server";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Perlu ditinjau · TaMoney" };

export default async function InboxPage() {
  const { supabase } = await requireUser();
  const [items, wallets, categories, t] = await Promise.all([
    getPendingInbox(supabase),
    getWallets(supabase),
    getCategories(supabase),
    getT(),
  ]);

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
