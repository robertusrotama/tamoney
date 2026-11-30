import "server-only";
import { cache } from "react";
import { cardNetwork, type CardNetwork } from "./card-network";
import { decryptCard } from "./card-crypto";
import { fetchAllPages } from "./paging";
import { portfolioSummary } from "./portfolio";
import type { Supabase } from "./supabase/server";
import type { Profile } from "@/components/ui/Avatar";
import type { Category, Holding, Tx, Wallet } from "./types";
import { inDompetOrder } from "./wallet-groups";

export type TxWithCategory = Tx & { category_name: string | null; category_icon: string | null };

function must<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data as T;
}

/** Every stock position of the user (the Dompet portfolio panel and the Investasi Aktif wallets' value). */
export const getHoldings = cache(async (sb: Supabase): Promise<Holding[]> =>
  must(await sb.from("holdings").select("id,wallet_id,symbol,shares,avg_price,last_price,last_price_at").order("created_at")).map((h) => ({
    ...h,
    shares: Number(h.shares),
    avg_price: Number(h.avg_price),
    last_price: h.last_price === null ? null : Number(h.last_price),
  })),
);

// cache(): layout and page ask for the same data in one request; arguments must be primitives/same refs.
export const getWallets = cache(async (sb: Supabase, includeArchived = false): Promise<Wallet[]> => {
  let q = sb.from("wallets").select("id,name,type,initial_balance,archived_at,color,pattern,logo,card_last4,credit_limit,funding_wallet_id").order("sort_order").order("created_at");
  if (!includeArchived) q = q.is("archived_at", null);
  const [wallets, balances, holdings] = await Promise.all([q, sb.from("wallet_balances").select("wallet_id,balance"), getHoldings(sb)]);
  const byId = new Map(must(balances).map((b) => [b.wallet_id as string, Number(b.balance)]));
  return inDompetOrder(must(wallets)).map((w) => {
    // An Investasi Aktif wallet is worth its positions (last known prices), not what the transfers into it add up to.
    const stock = w.type === "stock" ? portfolioSummary(holdings.filter((h) => h.wallet_id === w.id)) : null;
    return {
      ...w,
      initial_balance: Number(w.initial_balance),
      balance: stock ? stock.value : (byId.get(w.id) ?? 0),
      credit_limit: w.credit_limit === null ? null : Number(w.credit_limit),
      funding_wallet_id: w.funding_wallet_id ?? null,
      invested: stock ? stock.cost : null,
    };
  });
});

/** Visa / Mastercard per wallet, read from the encrypted card number here on the server: only the network leaves it, never the number. */
export const getCardNetworks = cache(async (sb: Supabase): Promise<Record<string, CardNetwork>> => {
  const out: Record<string, CardNetwork> = {};
  for (const w of must(await sb.from("wallets").select("id,card_enc").not("card_enc", "is", null))) {
    try {
      const n = cardNetwork(decryptCard(w.card_enc as string).number);
      if (n) out[w.id as string] = n;
    } catch {} // an unreadable card just has no logo
  }
  return out;
});

export async function getActiveWalletIds(sb: Supabase): Promise<string[]> {
  return must(await sb.from("wallets").select("id").is("archived_at", null)).map((w) => w.id as string);
}

/** Display name + avatar; falls back to the e-mail's local part when no name was given at sign-up. */
export const getProfile = cache(async (sb: Supabase, email: string): Promise<Profile> => {
  const { data } = await sb.from("profiles").select("display_name,avatar,avatar_color").maybeSingle();
  return { display_name: data?.display_name || email.split("@")[0], avatar: data?.avatar ?? null, avatar_color: data?.avatar_color ?? null };
});

/** Pengaturan → Username (null until chosen). */
export const getUsername = cache(async (sb: Supabase): Promise<string | null> => {
  const { data } = await sb.from("profiles").select("username").maybeSingle();
  return data?.username ?? null;
});

/** Pengaturan → Dompet default (null until chosen, or if the column isn't there yet). */
export const getDefaultWalletId = cache(async (sb: Supabase): Promise<string | null> => {
  const { data } = await sb.from("profiles").select("default_wallet_id").maybeSingle();
  return data?.default_wallet_id ?? null;
});

export const getCategories = cache(async (sb: Supabase): Promise<Category[]> =>
  must(
    await sb
      .from("categories")
      .select("id,kind,name,icon,budget_group_id,subcategories(id,name)")
      .order("created_at")
      .order("created_at", { referencedTable: "subcategories" }),
  ),
);

const TX_COLUMNS =
  "id,kind,amount,wallet_id,to_wallet_id,category_id,note,occurred_at,goal_id,bill_id,budget_period_id,owed_amount,owed_note,owed_settled_at,reimburses_id,attachments,category:categories(name,icon)";

type TxRow = Tx & { category: { name: string; icon: string } | null };
const flatten = (rows: TxRow[]): TxWithCategory[] =>
  rows.map(({ category, ...t }) => ({
    ...t,
    amount: Number(t.amount),
    category_name: category?.name ?? null,
    category_icon: category?.icon ?? null,
  }));

/** Transactions with occurred_at in [startIso, endIso), newest first. */
export async function getTransactionsBetween(sb: Supabase, startIso: string, endIso: string): Promise<TxWithCategory[]> {
  const rows = await fetchAllPages(async (from, to) =>
    must(
      await sb
        .from("transactions")
        .select(TX_COLUMNS)
        .gte("occurred_at", startIso)
        .lt("occurred_at", endIso)
        .order("occurred_at", { ascending: false })
        .order("id") // stable order so pages don't overlap
        .range(from, to),
    ),
  );
  return flatten(rows as unknown as TxRow[]);
}

/** Just when/kind/amount/reimburses_id of every transaction in [startIso, endIso): what the Analitik heatmap and Dashboard trend need over a long range. */
export async function getActivityRows(
  sb: Supabase,
  startIso: string,
  endIso: string,
): Promise<{ occurred_at: string; kind: string; amount: number; reimburses_id: string | null }[]> {
  return fetchAllPages(async (from, to) =>
    must(
      await sb
        .from("transactions")
        .select("occurred_at,kind,amount,reimburses_id")
        .gte("occurred_at", startIso)
        .lt("occurred_at", endIso)
        .order("occurred_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
  );
}

export async function getRecentTransfers(sb: Supabase, limit = 10): Promise<TxWithCategory[]> {
  const rows = must(await sb.from("transactions").select(TX_COLUMNS).eq("kind", "transfer").order("occurred_at", { ascending: false }).limit(limit));
  return flatten(rows as unknown as TxRow[]);
}

export type BillPayment = { id: string; bill_id: string; amount: number; wallet_id: string; occurred_at: string };

/** Every recorded payment of a bill (manual "Bayar" and auto debit), newest first. */
export async function getBillPayments(sb: Supabase): Promise<BillPayment[]> {
  const rows = await fetchAllPages(async (from, to) =>
    must(
      await sb
        .from("transactions")
        .select("id,bill_id,amount,wallet_id,occurred_at")
        .not("bill_id", "is", null)
        .order("occurred_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
  );
  return rows.map((r) => ({ ...r, bill_id: r.bill_id as string, amount: Number(r.amount) }));
}
