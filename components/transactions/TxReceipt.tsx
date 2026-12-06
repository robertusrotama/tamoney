"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, useTransition } from "react";
import { useT } from "@/components/I18n";
import { Button } from "@/components/ui/Button";
import { Dialog, useDialog } from "@/components/ui/Dialog";
import { FormError } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { TransferForm } from "@/components/wallets/TransferForm";
import { WALLET_ICON } from "@/components/wallets/style";
import { deleteTransaction } from "@/lib/actions/transactions";
import { resolveBankLogo } from "@/lib/bank-logo-match";
import type { TxWithCategory } from "@/lib/queries";
import { wibDate } from "@/lib/reports";
import type { Category, Wallet } from "@/lib/types";
import { touchesStock } from "@/lib/wallet-groups";
import type { Saved, SavedWallet } from "./QuickPicks";
import { DraggableReceipt, PRINT_EASE, RECEIPT_KIND, ReceiptCard } from "./SavedScreen";
import { TxForm } from "./TxForm";

function walletRef(w?: Wallet): SavedWallet | undefined {
  return w && { name: w.name, icon: WALLET_ICON[w.type], logo: resolveBankLogo(w.logo, w.name)?.key };
}

function toSaved(tx: TxWithCategory, allWallets: Wallet[]): Saved {
  const w = allWallets.find((x) => x.id === tx.wallet_id);
  const to = tx.to_wallet_id ? allWallets.find((x) => x.id === tx.to_wallet_id) : undefined;
  return {
    kind: tx.kind,
    amount: tx.amount,
    label: tx.kind === "transfer" ? `${w?.name ?? ""} → ${to?.name ?? ""}` : (tx.category_name ?? tx.note ?? ""),
    icon: tx.kind === "transfer" ? "swap_horiz" : (tx.category_icon ?? "receipt"),
    wallet: walletRef(w),
    to: walletRef(to),
    category: tx.category_name ?? undefined,
    note: tx.note ?? undefined,
    date: wibDate(tx.occurred_at),
    attachments: tx.attachments?.length || undefined,
    owedBy: tx.owed_amount != null ? (tx.owed_note ?? "") : undefined,
  };
}

function ReceiptSheet({
  tx,
  allWallets,
  onEdit,
  onDelete,
  onClose,
}: {
  tx: TxWithCategory;
  allWallets: Wallet[];
  onEdit: (e: React.MouseEvent<HTMLElement>) => void;
  onDelete: (e: React.MouseEvent<HTMLElement>) => void;
  onClose: () => void;
}) {
  const t = useT();
  const reduce = useReducedMotion();
  const [settled, setSettled] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const ready = settled || !!reduce;

  useEffect(() => {
    if (!ready) return;
    const id = requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el) setOverflows(el.scrollHeight > el.clientHeight + 2);
    });
    return () => cancelAnimationFrame(id);
  }, [ready, tx.id]);

  const saved = toSaved(tx, allWallets);
  const stock = touchesStock(tx, allWallets);
  const subtitle = saved.wallet?.name ? `${t(RECEIPT_KIND[tx.kind])} · ${saved.wallet.name}` : t(RECEIPT_KIND[tx.kind]);

  return (
    <motion.div
      className="receipt-stage receipt-blur fixed inset-0 z-0 flex flex-col overflow-hidden text-on-surface"
      initial={{ opacity: 0 }}
      animate={{ opacity: dismissing ? 0 : 1 }}
      exit={{ opacity: 0, transition: { duration: dismissing ? 0.05 : 0.22, ease: PRINT_EASE } }}
      transition={{ duration: 0.24, ease: PRINT_EASE }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={scrollRef}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className={`relative min-h-0 flex-1 px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-2 md:px-5 md:pt-6 ${
          ready && !dismissing
            ? overflows
              ? "overflow-y-auto overscroll-contain"
              : "overflow-visible"
            : "overflow-hidden"
        }`}
      >
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="mx-auto flex min-h-full w-full max-w-[380px] flex-col justify-end py-1 md:justify-center"
        >
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: "100%" }}
            animate={{ opacity: 1, y: "0%" }}
            exit={
              reduce || dismissing
                ? { opacity: 0, transition: { duration: 0.05 } }
                : { opacity: 0, y: "100%", transition: { duration: 0.22, ease: "easeIn" } }
            }
            transition={reduce ? { duration: 0.15 } : { type: "spring", bounce: 0, duration: 0.45 }}
            onAnimationComplete={() => setSettled(true)}
            className="my-auto w-full will-change-transform"
          >
            <DraggableReceipt
              canDrag={ready && !overflows}
              shadow
              onDismissStart={() => setDismissing(true)}
              onDismiss={onClose}
            >
              <ReceiptCard
                result={saved}
                now={new Date(tx.occurred_at)}
                headline={t("Detail transaksi")}
                subtitle={subtitle}
                instant
              />
            </DraggableReceipt>
          </motion.div>
        </div>
      </div>

      {/* Action buttons below the receipt */}
      <motion.div
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
        animate={{ opacity: dismissing ? 0 : 1, y: dismissing ? 12 : 0 }}
        exit={reduce || dismissing ? { opacity: 0, transition: { duration: 0.05 } } : { opacity: 0, y: 16, transition: { duration: 0.18 } }}
        transition={reduce ? { duration: 0.15 } : { type: "spring", bounce: 0, duration: 0.4, delay: 0.06 }}
        className={`mx-auto w-full max-w-[380px] shrink-0 px-4 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:px-5 md:pb-6 ${
          dismissing ? "pointer-events-none" : ""
        }`}
      >
        {stock ? (
          <p className="rounded-full bg-card px-4 py-3 text-center text-[13px] font-medium text-on-surface-variant shadow-pop">
            {t("Dikelola lewat Beli/Jual")}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <motion.button
              type="button"
              disabled={dismissing}
              whileTap={{ scale: 0.97 }}
              onClick={onEdit}
              className="flex h-12 items-center justify-center gap-1.5 rounded-full bg-card text-[15px] font-semibold text-on-surface shadow-pop hover:brightness-95 dark:hover:brightness-125"
            >
              <Icon name="edit" className="text-[18px]" /> {t("Ubah")}
            </motion.button>
            <motion.button
              type="button"
              disabled={dismissing}
              whileTap={{ scale: 0.97 }}
              onClick={onDelete}
              className="flex h-12 items-center justify-center gap-1.5 rounded-full bg-card text-[15px] font-semibold text-negative shadow-pop hover:brightness-95 dark:hover:brightness-125"
            >
              <Icon name="delete" className="text-[18px]" /> {t("Hapus")}
            </motion.button>
          </div>
        )}

        <div className="flex flex-col items-center gap-0.5 pt-3 text-on-surface-variant md:hidden">
          <Icon name="expand_more" className="text-[18px]" />
          <span className="text-[13px] font-medium">{t("Geser ke bawah untuk tutup")}</span>
        </div>

        <motion.button
          type="button"
          disabled={dismissing}
          whileTap={{ scale: 0.97 }}
          onClick={onClose}
          className="mt-2.5 hidden h-10 w-full items-center justify-center rounded-full bg-card/85 text-[14px] font-medium text-on-surface-variant hover:bg-card hover:text-on-surface md:flex"
        >
          {t("Tutup")}
        </motion.button>
      </motion.div>
    </motion.div>
  );
}

/**
 * Shared transaction receipt modal for history lists (Riwayat, Dompet, Rencana): tapping a row slides the
 * receipt up from the bottom with Ubah & Hapus buttons underneath, and dragging the receipt down dismisses it.
 */
export function useTxReceipt(allWallets: Wallet[], categories: Category[]) {
  const [tx, setTx] = useState<TxWithCategory | null>(null);
  const [cached, setCached] = useState<TxWithCategory | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const edit = useDialog();
  const del = useDialog();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const t = useT();

  useEffect(() => {
    if (tx && !ref.current?.open) ref.current?.showModal();
  }, [tx]);

  const open = (item: TxWithCategory) => {
    setError(undefined);
    setCached(item);
    setTx(item);
  };

  const close = () => setTx(null);

  const askDelete = (e: React.MouseEvent<HTMLElement>) => {
    setError(undefined);
    del.show(e);
  };

  const remove = () => {
    if (!cached) return;
    start(async () => {
      const res = await deleteTransaction(cached.id);
      if (res.error) setError(res.error);
      else {
        del.close();
        close();
      }
    });
  };

  const wallets = cached ? allWallets.filter((w) => !w.archived_at || w.id === cached.wallet_id || w.id === cached.to_wallet_id) : [];

  const node = (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 text-on-surface backdrop:bg-transparent"
    >
      <AnimatePresence
        onExitComplete={() => {
          ref.current?.close();
          setCached(null);
        }}
      >
        {tx && (
          <ReceiptSheet
            key={tx.id}
            tx={tx}
            allWallets={allWallets}
            onEdit={edit.show}
            onDelete={askDelete}
            onClose={close}
          />
        )}
      </AnimatePresence>

      {cached && (
        <>
          <Dialog open={edit.open} origin={edit.origin} onClose={edit.close} title={cached.kind === "transfer" ? t("Ubah Transfer") : t("Ubah Transaksi")}>
            {cached.kind === "transfer" ? (
              <TransferForm
                wallets={wallets}
                initial={cached}
                onDone={() => {
                  edit.close();
                  close();
                }}
              />
            ) : (
              <TxForm
                wallets={wallets}
                categories={categories}
                initial={cached}
                onDone={() => {
                  edit.close();
                  close();
                }}
              />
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
        </>
      )}
    </dialog>
  );

  return { open, node };
}
