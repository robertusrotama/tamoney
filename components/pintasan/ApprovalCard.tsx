import { getT } from "@/lib/i18n-server";
import { getPendingInbox } from "@/lib/inbox";
import { getCategories, getWallets } from "@/lib/queries";
import type { Supabase } from "@/lib/supabase/server";
import { InboxList } from "./InboxList";

/** Top of Analitik: notifications from bank/e-wallet apps that need a yes before they become transactions. Renders nothing when empty. */
export async function ApprovalCard({ supabase }: { supabase: Supabase }) {
  const [items, wallets, categories, t] = await Promise.all([getPendingInbox(supabase), getWallets(supabase), getCategories(supabase), getT()]);
  if (!items.length) return null;
  return (
    <section aria-label={t("Menunggu persetujuan")} className="space-y-3">
      <h2 className="font-display px-1 text-[23px] leading-[1.15] tabular-nums">
        {t("Menunggu persetujuan")} · {items.length}
      </h2>
      <InboxList items={items} wallets={wallets.map((w) => ({ id: w.id, name: w.name }))} categories={categories} />
    </section>
  );
}
