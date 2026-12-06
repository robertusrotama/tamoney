"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { dayHeader } from "@/components/analytics/AnalyticsView";
import { useLocale, useT } from "@/components/I18n";
import { TxCard } from "@/components/transactions/TxCard";
import { useTxReceipt } from "@/components/transactions/TxReceipt";
import { Button, IconButton } from "@/components/ui/Button";
import { Dialog, useDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormError } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { MobileTabs } from "@/components/ui/MobileTabs";
import { Money } from "@/components/ui/Money";
import { deleteWallet, reorderWallets, revealCard, setWalletArchived } from "@/lib/actions/wallets";
import type { CardData } from "@/lib/card-crypto";
import type { CardNetwork } from "@/lib/card-network";
import { groupTxs } from "@/lib/drilldown";
import type { TxWithCategory } from "@/lib/queries";
import { investmentInsight, portfolioSummary } from "@/lib/portfolio";
import type { Category, Holding, Wallet } from "@/lib/types";
import { defaultTypeForTab, GROUP_TYPES, investTab, isLoan, shownBalance, walletGroup, walletTab, type WalletGroup } from "@/lib/wallet-groups";
import { AddWalletButton } from "./AddWalletButton";
import { FlipPanel } from "@/components/ui/FlipPanel";
import { FlipCard } from "./FlipCard";
import { InvestInsight } from "./InvestInsight";
import { MobileWalletSheet } from "./MobileWalletSheet";
import { MobileWalletStack } from "./MobileWalletStack";
import { Portfolio } from "./Portfolio";
import { useMedia } from "@/components/ui/useMedia";
import { SortableCard } from "./SortableCard";
import { WALLET_ICON } from "./style";
import { useQuotes } from "./useQuotes";
import { CARD_H, WalletBack, WalletFace } from "./WalletFace";
import { WalletForm } from "./WalletForm";

const STRIP = 52; // how much of each card behind the front one shows in the stack
const enter = { initial: { opacity: 0, y: 14, scale: 0.98 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { type: "spring", bounce: 0, duration: 0.4 } } as const;
const RECENT = 30; // transactions listed under the open card
const groups4 = (n: string) => n.replace(/(.{4})/g, "$1 ").trim();
const masked = (w: Wallet) => (w.card_last4 ? { number: `•••• ${w.card_last4}` } : undefined);

function RestoreButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const t = useT();
  return (
    <Button variant="tonal" size="sm" disabled={pending} onClick={() => start(() => void setWalletArchived(id, false))}>
      {t("Pulihkan")}
    </Button>
  );
}

// Dompet offers every type but the investments, which have their own page (Investasi).
const DOMPET_TYPES = [...GROUP_TYPES.saving, ...GROUP_TYPES.loan, ...GROUP_TYPES.other];

/**
 * Dompet: a stack of the tab's cards on the left (press one to pick it), the picked card in full on the right.
 * Press the card to turn it over (the details are decrypted on the server only then), and its recent
 * transactions sit below, opening like the ones in Riwayat. `scope="investasi"` is the Investasi page: the same
 * layout for the passive and active investment wallets (no tabs), and an active wallet shows its stock portfolio.
 */
export function DompetView({
  scope = "dompet",
  wallets,
  archived,
  allWallets,
  categories,
  txs,
  networks,
  holdings = [],
}: {
  scope?: "dompet" | "investasi";
  /** active wallets */
  wallets: Wallet[];
  archived: Wallet[];
  /** active and archived: a transaction may still point at an archived one */
  allWallets: Wallet[];
  categories: Category[];
  txs: TxWithCategory[];
  networks: Record<string, CardNetwork>;
  /** stock positions (Investasi page) */
  holdings?: Holding[];
}) {
  const t = useT();
  const locale = useLocale();
  const inv = scope === "investasi";
  const param = useSearchParams().get("tab");
  // Dompet: ?tab= is saving | loan | other. Investasi: portofolio | investasi | insight (insight lists every investment wallet and shows no card).
  const tab: string = inv ? investTab(param) : walletTab(param);
  const insightTab = inv && tab === "insight";
  const setTab = (v: string) => {
    setPick(null);
    setSheetMinY(undefined);
    const sp = new URLSearchParams(window.location.search);
    sp.set("tab", v);
    window.history.replaceState(null, "", `${window.location.pathname}?${sp}`);
  };
  const isInvest = (w: Wallet) => walletGroup(w.type) === "investasi" || walletGroup(w.type) === "portofolio";
  const shown = wallets.filter((w) => (insightTab ? isInvest(w) : walletGroup(w.type) === tab));
  // Drag-to-sort: the order dragged so far shows at once; the server keeps it (a wallet not in it stays after, in the server's order).
  const phone = useMedia("(max-width: 767px)");
  const [order, setOrder] = useState<string[]>([]);
  const latest = useRef<string[]>([]);
  const rank = (wid: string) => {
    const i = order.indexOf(wid);
    return i < 0 ? 1e9 : i;
  };
  const list = [...shown].sort((a, b) => rank(a.id) - rank(b.id));
  const archivedHere = archived.filter((w) => isInvest(w) === inv);
  const formTypes = inv ? [...GROUP_TYPES.investasi, ...GROUP_TYPES.portofolio] : DOMPET_TYPES;
  const addTab = (insightTab ? "investasi" : tab) as WalletGroup;
  const insight = inv ? investmentInsight(wallets, holdings) : null;
  const [pick, setPick] = useState<string | null>(null);
  const [sheetMinY, setSheetMinY] = useState<number | undefined>(undefined);
  const picked = insightTab ? null : phone ? (list.find((w) => w.id === pick) ?? null) : (list.find((w) => w.id === pick) ?? list[0] ?? null);
  const id = picked?.id ?? null;

  // An active investment wallet: its positions, priced live while the page is open, decide what the card shows.
  const positions = picked?.type === "stock" ? holdings.filter((h) => h.wallet_id === picked.id) : [];
  const live = useQuotes(positions.map((h) => h.symbol));
  const summary = portfolioSummary(positions, live.quotes);
  const current = picked && picked.type === "stock" ? { ...picked, balance: summary.value, invested: summary.cost } : picked;

  const [flipped, setFlipped] = useState(false);
  const [card, setCard] = useState<CardData | null>(null);
  const [error, setError] = useState<string>();
  const [seen, setSeen] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [, start] = useTransition();
  const move = (wid: string, to: number) => {
    const ids = list.map((w) => w.id).filter((x) => x !== wid);
    ids.splice(to, 0, wid);
    latest.current = ids;
    setOrder(ids);
  };
  const saveOrder = () => start(() => void reorderWallets(latest.current));
  // Another card is open: forget the previous one's turned state and revealed details (adjusted during render).
  if (id !== seen) {
    setSeen(id);
    setFlipped(false);
    setCard(null);
    setError(undefined);
    setEditing(false);
  }
  // Turning the card over decrypts its details on the server; turning it back clears them once it is face up again.
  const flip = () => {
    if (flipped) return setFlipped(false);
    setFlipped(true);
    if (card || !id) return;
    start(async () => {
      const res = await revealCard(id);
      setError(res.error);
      setCard(res.card ?? null);
      if (res.error) setFlipped(false);
    });
  };

  // Tambah Dompet turns the list card over into the wallet form (desktop); `opens` gives every opening a fresh form.
  const [adding, setAdding] = useState(false);
  const [opens, setOpens] = useState(0);
  useEffect(() => {
    if (!adding) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("dialog[open]") && setAdding(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [adding]);

  const [removing, setRemoving] = useState(false);
  const archive = () => {
    if (!current) return;
    const wid = current.id;
    setRemoving(false);
    if (phone) setPick(null);
    start(() => void setWalletArchived(wid, true));
  };
  const remove = async () => {
    if (!current) return;
    const wid = current.id;
    setRemoving(false);
    const res = await deleteWallet(wid);
    setError(res.error);
    if (!res.error && phone) setPick(null);
  };

  const receipt = useTxReceipt(allWallets, categories);
  const arc = useDialog();
  const names = new Map(allWallets.map((w) => [w.id, w.name]));
  const walletName = (wid: string) => names.get(wid) ?? "—";
  const mine = current ? txs.filter((x) => x.wallet_id === current.id || x.to_wallet_id === current.id).slice(0, RECENT) : [];
  const face = current?.card_last4
    ? card
      ? { number: groups4(card.number), expiry: card.expiry, holder: card.holder || undefined }
      : { number: `•••• •••• •••• ${current.card_last4}`, expiry: "••/••" }
    : null;
  const tabs: { value: string; label: string }[] = inv
    ? [
        { value: "portofolio", label: t("Portofolio") },
        { value: "investasi", label: t("Investasi") },
        { value: "insight", label: t("Insight") },
      ]
    : [
        { value: "saving", label: t("Saving") },
        { value: "loan", label: t("Credits") },
        { value: "other", label: t("Other") },
      ];

  const archivedBar = archivedHere.length > 0 && (
    <section className="flex shrink-0 items-center justify-between gap-3 rounded-[28px] bg-card py-3 pr-3 pl-6">
      <p className="flex items-center gap-2 text-[14px] text-on-surface-variant">
        <span aria-hidden className="size-2 shrink-0 rounded-full bg-on-surface-variant" />
        {t("{n} dompet diarsipkan", { n: archivedHere.length })}
      </p>
      <button
        type="button"
        onClick={arc.show}
        className="flex h-9 shrink-0 items-center rounded-full bg-inset px-[18px] text-[14px] font-medium hover:bg-surface-dim focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
      >
        {t("Lihat")}
      </button>
    </section>
  );

  return (
    // The frame (nav, profile) is in the layout: these containers fill its grid.
    <>
      <MobileTabs value={tab} onChange={setTab} options={tabs} layoutId="dompet-mobile-tab" />
      {phone ? (
        <>
          <AddWalletButton wallets={wallets} types={formTypes} investasi={inv} />
          {insightTab ? (
            <section className="rounded-[24px] bg-card p-3">
              <InvestInsight insight={insight} wallets={wallets} />
            </section>
          ) : (
            <MobileWalletStack
              list={list}
              tabKey={tab}
              inv={inv}
              networks={networks}
              pickedId={current?.id ?? null}
              flipped={flipped}
              face={face}
              onPick={(wid) => setPick(wid)}
              onFlip={flip}
              onFront={() => setCard(null)}
              onMove={move}
              onDrop={saveOrder}
              onSheetMinY={setSheetMinY}
            />
          )}
          {archivedBar}
          {current && (
            <MobileWalletSheet
              wallet={current}
              wallets={wallets}
              formTypes={formTypes}
              hasCardFace={!!face}
              flipped={flipped}
              error={error}
              editing={editing}
              minHalfY={sheetMinY}
              onEditChange={setEditing}
              onDelete={() => setRemoving(true)}
              onClose={() => {
                setPick(null);
                setSheetMinY(undefined);
              }}
              txs={mine}
              walletName={walletName}
              onOpenTx={(x) => receipt.open(x)}
              positions={positions}
              quotes={live.quotes}
              quotesAt={live.at}
              quotesStatus={live.status}
              onRefreshQuotes={live.refresh}
            />
          )}
        </>
      ) : (
        <>
          <FlipPanel
            className="md:col-start-1 md:row-start-2 md:min-h-0"
            flipped={adding}
            title={inv ? t("Tambah Investasi") : t("Tambah Dompet")}
            onClose={() => setAdding(false)}
            back={
              opens > 0 && <WalletForm key={opens} external wallets={wallets} types={formTypes} defaultType={defaultTypeForTab(addTab)} onDone={() => setAdding(false)} />
            }
            front={
              <>
                {shown.length === 0 ? (
                  <EmptyState icon={inv ? "show_chart" : "account_balance_wallet"} title={inv ? t("Belum ada dompet investasi") : t("Belum ada dompet di sini")}>
                    <p className="text-[15px]">
                      {inv ? t("Buat dompet Investasi Pasif untuk buying power, lalu Investasi Aktif untuk sahammu.") : t("Ketuk Tambah untuk membuat dompet dengan jenis di kelompok ini.")}
                    </p>
                  </EmptyState>
                ) : (
                  // negative margin + padding: room inside the scrolling box for the lifted card and its shadow, so neither is cut off
                  <div className="-mx-5 -mt-3 -mb-8 flex flex-col px-5 pt-3 pb-8 md:min-h-0 md:flex-1 md:overflow-y-auto [&>*]:shrink-0">
                    <div className="flex flex-col">
                      {list.map((w, i) => (
                        <SortableCard key={w.id} id={w.id} index={i} count={list.length} step={STRIP} axis="y" onMove={move} onDrop={saveOrder} style={{ zIndex: i + 1, marginBottom: i < list.length - 1 ? STRIP - CARD_H : 0 }}>
                          <motion.button
                            type="button"
                            onClick={() => {
                              setPick(w.id);
                              if (insightTab) setTab(walletGroup(w.type)); // from the Insight tab, a card opens in its own tab
                            }}
                            aria-pressed={w.id === id}
                            aria-label={t("Buka kartu {name}", { name: w.name })}
                            animate={{ y: w.id === id ? -8 : 0 }}
                            whileHover={{ y: -8 }}
                            whileTap={{ scale: 0.98 }}
                            transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                            className="relative block w-full rounded-[16px] text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            <WalletFace wallet={w} card={masked(w)} network={networks[w.id]} />
                          </motion.button>
                        </SortableCard>
                      ))}
                    </div>
                  </div>
                )}
              </>
            }
          />
          <div className="hidden md:col-start-1 md:row-start-3 md:block">
            <motion.button
              // Two separate buttons: the click that opens the form must not turn into a submit of it (it would save at once).
              key={adding ? "save" : "add"}
              // while the card is turned over this saves the form inside it (the form has no button of its own)
              {...(adding
                ? { type: "submit" as const, form: "wallet-form" }
                : {
                    type: "button" as const,
                    onClick: (e: React.MouseEvent) => {
                      e.preventDefault();
                      setOpens((n) => n + 1);
                      setAdding(true);
                    },
                  })}
              whileTap={{ scale: 0.97 }}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-semibold text-on-primary"
            >
              {adding ? (
                t("Simpan")
              ) : (
                <>
                  <Icon name="add" className="text-[18px]" /> {inv ? t("Tambah Investasi") : t("Tambah Dompet")}
                </>
              )}
            </motion.button>
          </div>

          <div className="flex min-w-0 flex-col gap-4 md:col-start-2 md:row-span-3 md:row-start-1 md:min-h-0">
            <section className="flex flex-col gap-3 rounded-[24px] bg-card p-3 md:min-h-0 md:flex-1 md:p-4">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-2 py-1">
                {editing ? (
                  <div className="flex items-center gap-2">
                    <IconButton onClick={() => setEditing(false)} aria-label={t("Kembali")}>
                      <Icon name="arrow_back" className="text-[20px]" />
                    </IconButton>
                    <h2 className="font-display text-[18px] leading-tight">{t("Ubah Dompet")}</h2>
                  </div>
                ) : (
                  <>
                    <h2 className="font-display text-[18px] leading-tight">{insightTab ? t("Insight") : inv ? t("Investasi") : t("Dompet")}</h2>
                    <div className="flex items-center gap-2">
                      <AddWalletButton wallets={wallets} types={formTypes} investasi={inv} />
                      {current && (
                        <Button variant="tonal" size="sm" onClick={() => setEditing(true)} aria-label={t("Ubah {name}", { name: current.name })}>
                          {t("Ubah")}
                        </Button>
                      )}
                      {current && (
                        <Button size="sm" onClick={() => setRemoving(true)} aria-label={t("Hapus {name}", { name: current.name })}>
                          {t("Hapus")}
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </div>

              {insightTab ? (
                <InvestInsight insight={insight} wallets={wallets} />
              ) : current && editing ? (
                <motion.div key="edit" {...enter} className="px-2 pb-2 md:min-h-0 md:flex-1 md:overflow-y-auto">
                  <WalletForm key={current.id} wallet={current} wallets={wallets} types={formTypes} onDone={() => setEditing(false)} />
                </motion.div>
              ) : current ? (
                // [&>*]:shrink-0: the card must keep its height, the box scrolls instead
                <motion.div key="view" {...enter} className="flex flex-col gap-3 md:min-h-0 md:flex-1 md:overflow-y-auto [&>*]:shrink-0">
                  {face ? (
                    <FlipCard
                      name={current.name}
                      flipped={flipped}
                      onToggle={flip}
                      onFront={() => setCard(null)}
                      front={<WalletFace wallet={current} card={masked(current)} network={networks[current.id]} />}
                      back={<WalletBack wallet={current} card={face} network={networks[current.id]} />}
                    />
                  ) : (
                    <FlipCard name={current.name} front={<WalletFace wallet={current} network={networks[current.id]} />} />
                  )}
                  <FormError message={error} />
                  {face && <p className="text-center text-[13px] text-on-surface-variant">{t("Ketuk kartu untuk melihat sisi belakang")}</p>}
                  {current.type === "stock" && (
                    <Portfolio
                      wallet={current}
                      holdings={positions}
                      fundingName={walletName(current.funding_wallet_id ?? "")}
                      quotes={live.quotes}
                      at={live.at}
                      status={live.status}
                      onRefresh={live.refresh}
                    />
                  )}

                  {mine.length === 0 ? (
                    <p className="px-2 py-6 text-center text-[13px] text-on-surface-variant">{t("Belum ada transaksi.")}</p>
                  ) : (
                    <div className="space-y-2">
                      {groupTxs(mine, "hari", "desc").map((g) => (
                        <div key={g.key} className="space-y-2">
                          <p className="px-2 pt-3 pb-1 text-[13px] text-on-surface-variant tabular-nums">{dayHeader(g.key, locale)}</p>
                          {g.items.map((x) => (
                            <TxCard
                              key={x.id}
                              tx={x}
                              walletName={walletName}
                              onOpen={() => receipt.open(x)}
                            />
                          ))}
                        </div>
                      ))}
                      <div className="flex justify-center pt-2">
                        <Link
                          href={`/?dompet=${current.id}`}
                          className="inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-semibold text-primary hover:bg-primary-container focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                        >
                          {t("Lihat semua")}
                        </Link>
                      </div>
                    </div>
                  )}
                </motion.div>
              ) : (
                <EmptyState icon={inv ? "show_chart" : "account_balance_wallet"} title={inv ? t("Belum ada dompet investasi") : t("Belum ada dompet")}>
                  <p className="text-[15px]">
                    {inv ? t("Buat dompet Investasi Pasif untuk buying power, lalu Investasi Aktif untuk sahammu.") : t("Buat dompet pertama: tunai, rekening bank, e-wallet, atau kartu kredit.")}
                  </p>
                </EmptyState>
              )}
            </section>

            {archivedBar}
          </div>
        </>
      )}

      <Dialog open={removing} onClose={() => setRemoving(false)} title={t("Hapus {name}?", { name: current?.name ?? "" })}>
        <p className="mb-5 text-[14px] text-on-surface-variant">
          {t("Arsipkan menyembunyikan dompet dan menyimpan riwayatnya (bisa dipulihkan). Hapus permanen tidak bisa dibatalkan dan hanya bisa untuk dompet yang belum punya transaksi.")}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="tonal" onClick={archive}>
            {t("Arsipkan")}
          </Button>
          <Button variant="destructive" onClick={remove}>
            {t("Hapus permanen")}
          </Button>
        </div>
      </Dialog>

      <Dialog open={arc.open} origin={arc.origin} onClose={arc.close} title={t("Diarsipkan")}>
        <p className="mb-3 text-[13px] text-on-surface-variant">{t("Tidak muncul di pilihan dan total saldo. Riwayatnya tetap tersimpan.")}</p>
        <ul className="overflow-hidden rounded-[16px] bg-inset">
          {archivedHere.map((w) => (
            <li key={w.id} className="flex items-center gap-3 border-b border-outline px-4 py-2.5 last:border-0">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-card text-on-surface-variant">
                <Icon name={WALLET_ICON[w.type]} className="text-[19px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[17px]">{w.name}</p>
                <p className="text-[13px] text-on-surface-variant">
                  {isLoan(w.type) ? t("Terakhir terpakai") : t("Saldo terakhir")} <Money value={shownBalance(w.type, w.balance)} />
                </p>
              </div>
              <RestoreButton id={w.id} />
            </li>
          ))}
        </ul>
      </Dialog>
      {receipt.node}
    </>
  );
}
