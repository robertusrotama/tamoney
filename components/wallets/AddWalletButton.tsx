"use client";

import { useSearchParams } from "next/navigation";
import { useT } from "@/components/I18n";
import { defaultTypeForTab, walletTab } from "@/lib/wallet-groups";
import { WalletDialog } from "./WalletForm";

/**
 * Phones only (data-add): the + in the tab bar presses this, and the wallet form opens as a dialog. Desktop adds a wallet
 * from the card at the bottom of the list instead. The form opens on a type of the tab you are on (Loan tab → Kartu Kredit).
 */
export function AddWalletButton() {
  const t = useT();
  const type = defaultTypeForTab(walletTab(useSearchParams().get("tab")));
  return (
    <span className="sr-only md:hidden">
      <WalletDialog variant="primary" defaultType={type} add>
        {t("Tambah Dompet")}
      </WalletDialog>
    </span>
  );
}
