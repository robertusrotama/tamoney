import "server-only";
import { cache } from "react";
import { cardNetwork, type CardNetwork } from "./card-network";
import { decryptCard } from "./card-crypto";
import { fetchAllPages } from "./paging";
import type { Supabase } from "./supabase/server";
import type { Profile } from "@/components/ui/Avatar";
import type { Category, Tx, Wallet } from "./types";

export type TxWithCategory = Tx & { category_name: string | null; category_icon: string | null };

function must<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data as T;
}

// cache(): layout and page ask for the same data in one request; arguments must be primitives/same refs.
export const getWallets = cache(async (sb: Supabase, includeArchived = false): Promise<Wallet[]> => {
  let q = sb.from("wallets").select("id,name,type,initial_balance,archived_at,color,pattern,logo,card_last4,credit_limit").order("created_at");
  if (!includeArchived) q = q.is("archived_at", null);
  const [wallets, balances] = await Promise.all([q, sb.from("wallet_balances").select("wallet_id,balance")]);
  const byId = new Map(must(balances).map((b) => [b.wallet_id as string, Number(b.balance)]));
  return must(wallets).map((w) => ({ ...w, initial_balance: Number(w.initial_balance), balance: byId.get(w.id) ?? 0, credit_limit: w.credit_limit === null ? null : Number(w.credit_limit) }));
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
  must(await sb.from("categories").select("id,kind,name,icon,budget_group_id").order("created_at")),
);

const TX_COLUMNS =
  "id,kind,amount,wallet_id,to_wallet_id,category_id,note,occurred_at,goal_id,bill_id,budget_period_id,owed_amount,owed_note,owed_settled_at,reimburses_id,category:categories(name,icon)";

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

/** Just when/kind/amount of every transaction in [startIso, endIso): what the Analitik heatmap needs over a long range. */
export async function getActivityRows(sb: Supabase, startIso: string, endIso: string): Promise<{ occurred_at: string; kind: string; amount: number }[]> {
  return fetchAllPages(async (from, to) =>
    must(
      await sb
        .from("transactions")
        .select("occurred_at,kind,amount")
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
