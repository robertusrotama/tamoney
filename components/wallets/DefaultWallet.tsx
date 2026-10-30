"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Wallet } from "@/lib/types";

const Ctx = createContext<string | null>(null);

/** Pengaturan → Dompet default, for every Catat form under the app shell. */
export function DefaultWalletProvider({ id, children }: { id: string | null; children: ReactNode }) {
  return <Ctx.Provider value={id}>{children}</Ctx.Provider>;
}

/** The wallet preselected as the source: the chosen default if it's in `wallets`, otherwise the first one. */
export function useDefaultWalletId(wallets: Wallet[]) {
  const id = useContext(Ctx);
  return wallets.some((w) => w.id === id) ? id! : (wallets[0]?.id ?? "");
}
