"use client";

import { motion } from "motion/react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { AmountInput } from "@/components/ui/AmountInput";
import { useT } from "@/components/I18n";
import { Button, IconButton } from "@/components/ui/Button";
import { Dialog, useDialog } from "@/components/ui/Dialog";
import { Field, FormError, Input } from "@/components/ui/Field";
import { Picker } from "@/components/ui/Picker";
import { useFormDone } from "@/components/ui/useFormDone";
import { saveWallet } from "@/lib/actions/wallets";
import { Icon } from "@/components/ui/Icon";
import { WALLET_TYPE_LABEL, type Wallet, type WalletType } from "@/lib/types";
import { balanceCarriesOver, isLoan, shownBalance } from "@/lib/wallet-groups";
import { CARD_COLORS, MOTIFS, WALLET_ICON, cardStyle, type CardColor } from "./style";
import { LogoPicker } from "./LogoPicker";
import { WalletFace } from "./WalletFace";

const ALL_TYPES = Object.keys(WALLET_TYPE_LABEL) as WalletType[];

/** The wallet form. `external` = saved by a button outside it (the Tambah Dompet card's Simpan, `form="wallet-form"`). */
export function WalletForm({
  wallet,
  wallets = [],
  types = ALL_TYPES,
  defaultType,
  onDone,
  external,
}: {
  wallet?: Wallet;
  /** The user's wallets: an Investasi Aktif wallet picks its buying power from these. */
  wallets?: Wallet[];
  /** The wallet types this page offers (Dompet leaves out the investments, Investasi offers only those). */
  types?: WalletType[];
  defaultType?: WalletType;
  onDone: () => void;
  external?: boolean;
}) {
  const { state, pending, onSubmit } = useFormDone(saveWallet, onDone);
  const t = useT();
  // Controlled only so the preview card updates live as you type and pick
  const [name, setName] = useState(wallet?.name ?? "");
  const [type, setType] = useState<WalletType>(wallet?.type ?? defaultType ?? "cash");
  const [funding, setFunding] = useState(wallet?.funding_wallet_id ?? "");
  const stock = type === "stock";
  const fundingOptions = wallets.filter((w) => !w.archived_at && w.type !== "stock" && !isLoan(w.type) && w.id !== wallet?.id);
  const [color, setColor] = useState(wallet?.color ?? "");
  const [pattern, setPattern] = useState(wallet?.pattern ?? "");
  const [logo, setLogo] = useState(wallet?.logo ?? "");
  const look = { type, color: color || null, pattern: pattern || null, logo: logo || null };
  const cardType = type === "bank" || type === "credit";
  const loan = isLoan(type);
  // Switching between loan and non-loan would turn a debt into money (or back): the balance is then left as it is.
  const keepBalance = !wallet || balanceCarriesOver(wallet.type, type); // credit card / Pay Later: a limit and what is used, instead of a balance
  // Stored card: keep it unless the user replaces or removes it.
  const [cardMode, setCardMode] = useState<"keep" | "edit" | "clear">(wallet?.card_last4 ? "keep" : "edit");

  return (
    <form method="post" id={external ? "wallet-form" : undefined} onSubmit={onSubmit} className="space-y-4">
      {wallet && <input type="hidden" name="id" value={wallet.id} />}
      <input type="hidden" name="color" value={color} />
      <input type="hidden" name="pattern" value={pattern} />
      <input type="hidden" name="logo" value={logo} />

      <WalletFace wallet={{ ...look, name: name || t("Dompet baru"), balance: wallet?.balance ?? 0, credit_limit: wallet?.credit_limit ?? null, invested: wallet?.invested ?? null }} />

      <Field label={t("Nama dompet")}>
        <Input name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={50} required placeholder={t("Contoh: BCA, GoPay, Tunai")} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Jenis")}>
          <Picker
            name="type"
            label={t("Jenis")}
            value={type}
            onChange={(v) => setType(v as WalletType)}
            options={types.map((v) => ({ value: v, label: WALLET_TYPE_LABEL[v], icon: WALLET_ICON[v] }))}
          />
        </Field>
        {loan ? (
          <Field label={t("Limit")}>
            <AmountInput key="limit" name="credit_limit" defaultValue={wallet?.credit_limit ?? undefined} required={false} />
          </Field>
        ) : stock ? (
          <Field label={t("Buying power dari")} info={fundingOptions.length === 0 ? t("Buat dompet Investasi Pasif atau rekening dulu untuk buying power") : undefined}>
            <Picker
              name="funding_wallet_id"
              label={t("Buying power dari")}
              value={funding}
              onChange={setFunding}
              options={fundingOptions.map((w) => ({ value: w.id, label: w.name, icon: WALLET_ICON[w.type] }))}
            />
          </Field>
        ) : keepBalance ? (
          <Field label={t("Saldo saat ini")} info={wallet ? t("Setiap perubahan saldo tercatat di riwayat dompet") : undefined}>
            <AmountInput key="balance" name="balance" defaultValue={wallet?.balance} required={false} />
          </Field>
        ) : (
          <span />
        )}
      </div>
      {!keepBalance && (
        <p className="px-1 text-[13px] text-on-surface-variant">
          {t("Jenis berpindah antara Loan dan bukan Loan: saldo dompet tidak diubah. Ubah saldonya lewat Ubah setelah menyimpan.")}
        </p>
      )}
      {loan && keepBalance && (
        <Field label={t("Terpakai saat ini")} info={wallet ? t("Setiap perubahan saldo tercatat di riwayat dompet") : undefined}>
          <AmountInput key="used" name="balance" defaultValue={wallet ? shownBalance(type, wallet.balance) : undefined} required={false} />
        </Field>
      )}

      {cardType && (
        <div role="group" aria-label={t("Data kartu (terenkripsi)")} className="space-y-3 rounded-[16px] bg-surface-dim/50 p-3">
          <p className="flex items-center gap-1 px-1 text-[13px] font-medium text-on-surface-variant">
            <Icon name="lock" className="text-[15px]" /> {t("Data kartu (terenkripsi)")}
          </p>
          {cardMode === "keep" ? (
            <div className="flex items-center gap-2">
              <span className="flex-1 text-[15px] tabular-nums">•••• •••• •••• {wallet?.card_last4}</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => setCardMode("edit")}>
                {t("Ganti")}
              </Button>
              <Button type="button" variant="danger" size="sm" onClick={() => setCardMode("clear")}>
                {t("Hapus")}
              </Button>
            </div>
          ) : cardMode === "clear" ? (
            <div className="flex items-center gap-2">
              <input type="hidden" name="card_clear" value="1" />
              <span className="flex-1 text-[15px] text-on-surface-variant">{t("Data kartu akan dihapus saat disimpan")}</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => setCardMode("keep")}>
                {t("Batal")}
              </Button>
            </div>
          ) : (
            <>
              <Field label={t("Nomor kartu")}>
                <Input name="card_number" inputMode="numeric" autoComplete="off" placeholder="1234 5678 9012 3456" maxLength={23} className="font-mono tabular-nums" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Berlaku hingga")}>
                  <Input name="card_expiry" inputMode="numeric" autoComplete="off" placeholder="BB/TT" maxLength={5} className="font-mono tabular-nums" onChange={(e) => {
                    const d = e.target.value.replace(/\D/g, "").slice(0, 4);
                    e.target.value = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
                  }} />
                </Field>
                <Field label={t("Nama di kartu")}>
                  <Input name="card_holder" autoComplete="off" maxLength={40} placeholder={t("Opsional")} />
                </Field>
              </div>
              <p className="px-1 text-[12px] text-on-surface-variant">{t("CVV tidak pernah disimpan.")}</p>
            </>
          )}
        </div>
      )}

      <LogoPicker value={logo} name={name} onChange={setLogo} />

      <fieldset className="space-y-2">
        <legend className="px-1 text-[13px] text-on-surface-variant">{t("Warna kartu")}</legend>
        <div role="radiogroup" aria-label={t("Warna kartu")} className="flex flex-wrap gap-2.5">
          <Swatch label={t("Otomatis (sesuai jenis)")} selected={!color} onSelect={() => setColor("")} style={cardStyle({ type })}>
            <Icon name="auto_awesome" className="text-[15px] text-white" />
          </Swatch>
          {(Object.keys(CARD_COLORS) as CardColor[]).map((c) => (
            <Swatch key={c} label={t(CARD_COLORS[c][2])} selected={color === c} onSelect={() => setColor(c)} style={cardStyle({ type, color: c })} />
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="px-1 text-[13px] text-on-surface-variant">{t("Motif")}</legend>
        <div role="radiogroup" aria-label={t("Motif")} className="grid grid-cols-5 gap-2">
          {MOTIFS.map(({ key: p, label }) => {
            const selected = (pattern || "plain") === p;
            return (
              <motion.button
                key={p}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setPattern(p === "plain" ? "" : p)}
                whileTap={{ scale: 0.94 }}
                className="space-y-1 text-center"
              >
                <span
                  style={cardStyle({ ...look, pattern: p })}
                  className={`block h-10 rounded-[8px] ring-offset-2 ring-offset-card ${selected ? "ring-2 ring-primary" : ""}`}
                />
                <span className={`block text-[12px] ${selected ? "font-semibold text-on-surface" : "text-on-surface-variant"}`}>
                  {t(label)}
                </span>
              </motion.button>
            );
          })}
        </div>
      </fieldset>

      <FormError message={state.error} />
      {!external && (
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? t("Menyimpan…") : t("Simpan")}
        </Button>
      )}
    </form>
  );
}

function Swatch({
  label,
  selected,
  onSelect,
  style,
  children,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
  style: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <motion.button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      title={label}
      onClick={onSelect}
      whileTap={{ scale: 0.88 }}
      animate={{ scale: selected ? 1.08 : 1 }}
      style={style}
      className={`flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-card ${selected ? "ring-2 ring-primary" : ""}`}
    >
      {children}
    </motion.button>
  );
}

/** A button that opens the wallet form in a dialog (add when no wallet, edit otherwise). */
export function WalletDialog({
  wallet,
  wallets,
  types,
  children,
  label,
  variant = "primary",
  defaultType,
  add,
  size,
}: {
  wallet?: Wallet;
  /** Needed when the form may create an Investasi Aktif wallet (its buying power picker). */
  wallets?: Wallet[];
  types?: WalletType[];
  children: ReactNode;
  label?: string;
  size?: "md" | "sm";
  variant?: "primary" | "tonal" | "icon" | "ghost";
  defaultType?: WalletType;
  /** the page's one add button: the + in the phone tab bar presses it (data-add) */
  add?: boolean;
}) {
  const d = useDialog();
  const t = useT();
  return (
    <>
      {variant === "icon" ? (
        <IconButton onClick={d.show} aria-label={label} tone="inherit">
          {children}
        </IconButton>
      ) : (
        <Button variant={variant} size={size} onClick={d.show} data-add={add ? "wallet" : undefined}>
          {children}
        </Button>
      )}
      <Dialog open={d.open} origin={d.origin} onClose={d.close} title={wallet ? t("Ubah Dompet") : t("Tambah Dompet")}>
        <WalletForm wallet={wallet} wallets={wallets} types={types} defaultType={defaultType} onDone={d.close} />
      </Dialog>
    </>
  );
}
