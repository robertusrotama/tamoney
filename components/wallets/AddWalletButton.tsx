"use client";

import { useSearchParams } from "next/navigation";
import { useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { defaultTypeForTab, walletTab } from "@/lib/wallet-groups";
import { WalletDialog } from "./WalletForm";

/**
 * "Tambah" in the Dompet header (data-add): visible on the web, hidden on phones where the + in the tab bar presses it.
 * The form opens on a type of the tab you are on (Loan tab → Kartu Kredit).
 */
export function AddWalletButton() {
  const t = useT();
  const type = defaultTypeForTab(walletTab(useSearchParams().get("tab")));
  return (
    <span className="sr-only md:not-sr-only">
      <WalletDialog variant="tonal" defaultType={type} add>
        <Icon name="add" className="text-[18px]" /> {t("Tambah")}
      </WalletDialog>
    </span>
  );
}
