"use client";

import { useState, useTransition } from "react";
import { useT } from "@/components/I18n";
import { Button, IconButton } from "@/components/ui/Button";
import { Dialog, useDialog } from "@/components/ui/Dialog";
import { FormError } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { TransferForm } from "@/components/wallets/TransferForm";
import { deleteTransaction } from "@/lib/actions/transactions";
import type { Category, Tx, Wallet } from "@/lib/types";
import { touchesStock } from "@/lib/wallet-groups";
import { TxForm } from "./TxForm";

/** Edit + delete for one history row. allWallets includes archived ones; the form offers active + this row's own. `tiles` = the big blue/red squares of an opened row. */
export function TxActions({ tx, allWallets, categories, tiles }: { tx: Tx; allWallets: Wallet[]; categories: Category[]; tiles?: boolean }) {
  const edit = useDialog();
  const del = useDialog();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const t = useT();
  const wallets = allWallets.filter((w) => !w.archived_at || w.id === tx.wallet_id || w.id === tx.to_wallet_id);

  const remove = () =>
    start(async () => {
      const res = await deleteTransaction(tx.id);
      if (res.error) setError(res.error);
      else del.close();
    });

  const tile =
    "flex w-16 items-center justify-center rounded-[16px] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none";
  const askDelete = (e: React.MouseEvent<HTMLElement>) => {
    setError(undefined);
    del.show(e);
  };
  // A buy/sell transfer follows the positions: undoing it by hand would leave the buying power and the portfolio out of step.
  if (touchesStock(tx, allWallets)) return <p className={`flex items-center text-[12px] text-on-surface-variant ${tiles ? "h-full" : ""}`}>{t("Dikelola lewat Beli/Jual")}</p>;
  return (
    <div className={tiles ? "flex h-full gap-2" : "-mr-2 flex shrink-0"}>
      {tiles ? (
        <>
          <button type="button" onClick={edit.show} aria-label={t("Ubah transaksi")} className={`${tile} bg-primary text-on-primary`}>
            <Icon name="edit" className="text-[20px]" />
          </button>
          <button type="button" onClick={askDelete} aria-label={t("Hapus transaksi")} className={`${tile} bg-negative text-white`}>
            <Icon name="delete" className="text-[20px]" />
          </button>
        </>
      ) : (
        <>
          <IconButton onClick={edit.show} aria-label={t("Ubah transaksi")}>
            <Icon name="edit" className="text-[18px]" />
          </IconButton>
          <IconButton onClick={askDelete} aria-label={t("Hapus transaksi")} className="hover:bg-negative-container hover:!text-negative">
            <Icon name="delete" className="text-[18px]" />
          </IconButton>
        </>
      )}

      <Dialog open={edit.open} origin={edit.origin} onClose={edit.close} title={tx.kind === "transfer" ? t("Ubah Transfer") : t("Ubah Transaksi")}>
        {tx.kind === "transfer" ? (
          <TransferForm wallets={wallets} initial={tx} onDone={edit.close} />
        ) : (
          <TxForm wallets={wallets} categories={categories} initial={tx} onDone={edit.close} />
        )}
      </Dialog>

      <Dialog open={del.open} origin={del.origin} onClose={del.close} title={t("Hapus transaksi?")}>
        <p className="mb-4 text-[15px] text-on-surface-variant">{t("Transaksi dihapus permanen dan saldo dompet dihitung ulang.")}</p>
        <FormError message={error} />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="tonal" onClick={del.close}>
            {t("Batal")}
          </Button>
          <Button variant="danger" disabled={pending} onClick={remove}>
            {pending ? t("Menghapus…") : t("Hapus")}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
