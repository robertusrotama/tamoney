"use client";

import { useSearchParams } from "next/navigation";
import { useT } from "@/components/I18n";
import type { Wallet, WalletType } from "@/lib/types";
import { defaultTypeForTab, investTab, walletTab } from "@/lib/wallet-groups";
import { WalletDialog } from "./WalletForm";

/**
 * Phones only (data-add): the + in the tab bar presses this, and the wallet form opens as a dialog. Desktop adds a wallet
 * from the card at the bottom of the list instead. The form opens on a type of the tab you are on (Loan tab → Kartu Kredit).
 */
export function AddWalletButton({ wallets, types, investasi }: { wallets: Wallet[]; types: WalletType[]; investasi?: boolean }) {
  const t = useT();
  const param = useSearchParams().get("tab");
  const invest = investTab(param);
  const type = defaultTypeForTab(investasi ? (invest === "insight" ? "investasi" : invest) : walletTab(param));
  return (
    <span className="sr-only md:hidden">
      <WalletDialog variant="primary" wallets={wallets} types={types} defaultType={type} add>
        {t("Tambah Dompet")}
      </WalletDialog>
    </span>
  );
}
