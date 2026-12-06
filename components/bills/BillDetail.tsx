"use client";

import { motion } from "motion/react";
import { useContext, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useLocale, useT } from "@/components/I18n";
import { AmountInput } from "@/components/ui/AmountInput";
import { Button, IconButton } from "@/components/ui/Button";
import { Check } from "@/components/ui/Check";
import { useConfirm } from "@/components/ui/Confirm";
import { DateField } from "@/components/ui/DateField";
import { DialogFooter } from "@/components/ui/Dialog";
import { Field, FormError, Input } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { Picker } from "@/components/ui/Picker";
import { Segmented } from "@/components/ui/Segmented";
import { useFormDone } from "@/components/ui/useFormDone";
import { WALLET_ICON } from "@/components/wallets/style";
import { deleteBill, saveBill, skipBill } from "@/lib/actions/bills";
import { resolveBankLogo } from "@/lib/bank-logo-match";
import { dueLabel, dueStatus, type DueState } from "@/lib/bills";
import type { BillPayment } from "@/lib/queries";
import { wibDate } from "@/lib/reports";
import type { Bill, Cadence, Category, Wallet } from "@/lib/types";
import { BillVisualPicker } from "./BillVisualPicker";
import { PayBillButton } from "./PayBill";

const CADENCE: { value: Cadence; label: string }[] = [
  { value: "weekly", label: "Mingguan" },
  { value: "monthly", label: "Bulanan" },
  { value: "yearly", label: "Tahunan" },
];
const CADENCE_LABEL = { weekly: "Mingguan", monthly: "Bulanan", yearly: "Tahunan" } as const;

// WCAG AA verified hero surfaces (>= 5.6:1 with white text) + high-contrast badge colors on white pill.
const HERO: Record<DueState["kind"], { bg: string; gradient: string; icon: string; badgeColor: string }> = {
  late: { bg: "#a8242b", gradient: "linear-gradient(135deg, #c7323a 0%, #861820 100%)", icon: "error", badgeColor: "#c0262d" },
  soon: { bg: "#9a4b12", gradient: "linear-gradient(135deg, #be621c 0%, #7d3a0c 100%)", icon: "warning", badgeColor: "#b45309" },
  later: { bg: "#2e5b9a", gradient: "linear-gradient(135deg, #3b74c4 0%, #1f4173 100%)", icon: "event", badgeColor: "#1d4ed8" },
};

const EASE = [0.22, 1, 0.36, 1] as const;

const fmt = (locale: string, d: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...o, timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/** "Tiap tanggal 5" / "Tiap Senin" / "Tiap 5 Maret", from the bill's next due date. */
function every(b: Bill, locale: string) {
  if (b.cadence === "weekly") return `Tiap ${fmt(locale, b.next_due, { weekday: "long" })}`;
  const day = b.due_day ?? Number(b.next_due.slice(8));
  return b.cadence === "monthly" ? `Tiap tanggal ${day}` : `Tiap ${day} ${fmt(locale, b.next_due, { month: "long" })}`;
}

/**
 * The picked bill in full (right column on desktop, full-screen page on phones):
 * edge-to-edge header matching Goals, overlapped by a rounded detail sheet with boxed info tiles and payment history.
 * Pressing Ubah converts the view into rounded inline inputs right in place (including brand SVG logo & cover photo editing).
 */
export function BillDetail({
  bill,
  payments,
  wallets,
  allWallets,
  categories,
  today,
  onBack,
}: {
  bill: Bill;
  payments: BillPayment[];
  wallets: Wallet[];
  allWallets: Wallet[];
  categories: Category[];
  today: string;
  /** Phones: renders a floating back button over the top-left of the header and pins Bayar/Lewati to the bottom CTA. */
  onBack?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [confirm, dialog] = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [editing, setEditing] = useState(false);
  const [editingVisual, setEditingVisual] = useState(false);
  const [name, setName] = useState(bill.name);
  const [logoUrl, setLogoUrl] = useState(bill.logo_url ?? "");
  const [coverUrl, setCoverUrl] = useState(bill.cover_url ?? "");
  const [cadence, setCadence] = useState<Cadence>(bill.cadence);
  const [categoryId, setCategoryId] = useState(bill.category_id);
  const [autoDebit, setAutoDebit] = useState(bill.auto_debit);
  const footer = useContext(DialogFooter);

  const { state: editState, pending: saving, onSubmit } = useFormDone(saveBill, () => {
    setEditing(false);
    setEditingVisual(false);
  });
  const formId = `bill-edit-${bill.id}`;

  const startEdit = () => {
    setName(bill.name);
    setLogoUrl(bill.logo_url ?? "");
    setCoverUrl(bill.cover_url ?? "");
    setCadence(bill.cadence);
    setCategoryId(bill.category_id);
    setAutoDebit(bill.auto_debit);
    setEditingVisual(false);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setEditingVisual(false);
  };

  const s = dueStatus(bill, today);
  const hero = HERO[s.kind];
  const walletName = (id: string) => allWallets.find((w) => w.id === id)?.name ?? t("Diarsipkan");
  const category = categories.find((c) => c.id === bill.category_id);
  const selectedIcon = categories.find((c) => c.id === categoryId)?.icon ?? bill.icon;
  const activeLogo = editing ? logoUrl || null : bill.logo_url;
  const activeCover = editing ? coverUrl || null : bill.cover_url;
  const history = payments.filter((p) => p.bill_id === bill.id);
  const run = (fn: () => Promise<{ error?: string }>) => start(async () => setError((await fn()).error));

  const walletOptions = wallets.map((w) => ({
    value: w.id,
    label: w.name,
    icon: WALLET_ICON[w.type],
    logo: resolveBankLogo(w.logo, w.name)?.key,
  }));

  const skip = async () => {
    if (
      await confirm({
        title: t("Lewati {name}?", { name: bill.name }),
        message: t("Jatuh tempo pindah ke periode berikutnya tanpa mencatat pengeluaran."),
        confirmLabel: t("Lewati"),
      })
    )
      run(() => skipBill(bill.id, bill.next_due));
  };
  const remove = async () => {
    if (
      await confirm({
        title: t("Hapus {name}?", { name: bill.name }),
        message: t("Tagihan akan dihapus dan berhenti diingatkan. Riwayat pembayarannya tetap tersimpan."),
        confirmLabel: t("Hapus"),
        destructive: true,
      })
    )
      run(async () => {
        const res = await deleteBill(bill.id);
        if (!res.error) onBack?.();
        return res;
      });
  };

  const info: [string, string][] = [
    [t("Jatuh tempo berikutnya"), fmt(locale, bill.next_due, { day: "numeric", month: "short", year: "numeric" })],
    [t("Siklus"), `${t(CADENCE_LABEL[bill.cadence])} · ${every(bill, locale)}`],
    [t("Bayar dari"), walletName(bill.wallet_id)],
    [t("Kategori"), category?.name ?? t("Belum diatur")],
    [t("Pengingat"), bill.remind_days === 0 ? t("Pada hari H") : t("{n} hari sebelumnya", { n: bill.remind_days })],
    [t("Auto debet"), bill.auto_debit ? t("Aktif") : t("Nonaktif")],
  ];

  const statusPill = (
    <span
      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[13px] font-semibold shadow-pop"
      style={{ backgroundColor: "#ffffff", color: hero.badgeColor }}
    >
      <Icon name={hero.icon} className="text-[15px]" filled />
      {dueLabel(s, t)}
    </span>
  );

  // Phones: sticky CTA pinned to the bottom of the full-screen dialog (Lewati/Bayar in view mode, Batal/Simpan in edit mode).
  const mobileCta =
    onBack && footer
      ? createPortal(
          editing ? (
            <div className="flex items-center gap-2.5 border-t border-outline bg-card px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <Button type="button" variant="tonal" size="lg" className="flex-1" onClick={cancelEdit} disabled={saving}>
                {t("Batal")}
              </Button>
              <Button type="submit" form={formId} variant="primary" size="lg" className="flex-1" disabled={saving}>
                {saving ? t("Menyimpan…") : t("Simpan")}
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 border-t border-outline bg-card px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <Button variant="tonal" size="lg" className="flex-1" onClick={skip} disabled={pending}>
                <Icon name="skip_next" className="text-[18px]" /> {t("Lewati")}
              </Button>
              <PayBillButton bill={bill} wallets={wallets} size="lg" variant="primary" className="flex-1" />
            </div>
          ),
          footer,
        )
      : null;

  const content = (
    <>
      {/* Full-bleed header (Unsplash cover when set, otherwise status gradient) matching Goals */}
      <div
        data-detail-hero
        className="relative isolate flex h-56 w-full shrink-0 flex-col justify-between overflow-hidden md:h-60"
        style={activeCover ? { backgroundColor: hero.bg, minHeight: 224 } : { background: hero.gradient, minHeight: 224 }}
      >
        {activeCover ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={activeCover} alt={bill.name} className="pointer-events-none absolute inset-0 -z-20 size-full object-cover" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-28"
              style={{ background: "linear-gradient(to bottom, rgba(0,0,0,0.42) 0%, transparent 100%)" }}
            />
          </>
        ) : (
          <Icon
            name={editing ? selectedIcon : bill.icon}
            filled
            className="pointer-events-none absolute -right-4 -bottom-6 -z-10 text-[160px] text-white/12"
          />
        )}

        <div className="flex items-center justify-between gap-2 px-4 pt-4 md:px-5">
          {onBack ? (
            editing ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={cancelEdit}
                disabled={saving}
                className="border-0! bg-white! text-black! shadow-pop hover:brightness-95!"
              >
                {t("Batal")}
              </Button>
            ) : (
              <motion.button
                type="button"
                onClick={onBack}
                aria-label={t("Kembali")}
                whileTap={{ scale: 0.92 }}
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-black shadow-pop focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                <Icon name="arrow_back" className="text-[20px]" />
              </motion.button>
            )
          ) : (
            statusPill
          )}

          {/* Top-right actions: view mode vs inline edit mode */}
          <div className="flex items-center gap-2">
            {editing ? (
              <>
                {!onBack && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={cancelEdit}
                    disabled={saving}
                    className="border-0! bg-white! text-black! shadow-pop hover:brightness-95!"
                  >
                    {t("Batal")}
                  </Button>
                )}
                <Button type="submit" variant="primary" size="sm" disabled={saving} className="shadow-pop">
                  {saving ? t("Menyimpan…") : t("Simpan")}
                </Button>
              </>
            ) : (
              <>
                {!onBack && (
                  <PayBillButton bill={bill} wallets={wallets} size="sm" variant="primary" className="shadow-pop" />
                )}
                {!onBack && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={skip}
                    disabled={pending}
                    className="border-0! bg-white! text-black! shadow-pop hover:brightness-95!"
                  >
                    <Icon name="skip_next" className="text-[16px]" /> {t("Lewati")}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={startEdit}
                  className="border-0! bg-white! text-black! shadow-pop hover:brightness-95!"
                >
                  <Icon name="edit" className="text-[16px]" /> {t("Ubah")}
                </Button>
                <IconButton
                  aria-label={t("Hapus {name}", { name: bill.name })}
                  onClick={remove}
                  disabled={pending}
                  tone="inherit"
                  className="size-8! bg-white text-black shadow-pop hover:bg-white/90"
                >
                  <Icon name="delete" className="text-[17px]" />
                </IconButton>
              </>
            )}
          </div>
        </div>

        <div className="flex items-end justify-between gap-3 px-5 pb-11 md:px-6">
          {activeLogo ? (
            <span className="flex size-14 shrink-0 items-center justify-center rounded-[18px] bg-white p-2.5 shadow-pop">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={activeLogo} alt={bill.name} className="size-full object-contain" />
            </span>
          ) : (
            <span className="flex size-12 shrink-0 items-center justify-center rounded-[16px] bg-white/18 text-white backdrop-blur-md">
              <Icon name={editing ? selectedIcon : bill.icon} className="text-[26px]" filled />
            </span>
          )}

          {editing && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingVisual((v) => !v)}
              className="border-0! bg-white! text-black! shadow-pop hover:brightness-95!"
            >
              <Icon name="photo_camera" className="text-[16px]" />
              {editingVisual ? t("Tutup tampilan") : t("Logo & cover")}
            </Button>
          )}
        </div>
      </div>

      {/* Overlapping rounded detail sheet */}
      <div data-detail-sheet className="relative z-10 -mt-7 space-y-5 rounded-t-[28px] bg-card px-5 pt-6 pb-6 md:px-6">
        {editing ? (
          <div className="space-y-4">
            {editingVisual && (
              <div className="rounded-[20px] bg-inset p-3.5">
                <BillVisualPicker
                  querySeed={name}
                  icon={selectedIcon}
                  logoUrl={logoUrl}
                  coverUrl={coverUrl}
                  onLogoChange={setLogoUrl}
                  onCoverChange={setCoverUrl}
                />
              </div>
            )}

            <Field label={t("Nama tagihan")}>
              <Input
                name="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={50}
                placeholder="Contoh: Netflix, Kost, Wifi"
                className="rounded-full!"
                required
              />
            </Field>

            <Field label={t("Nominal tagihan")}>
              <AmountInput name="amount" defaultValue={bill.amount} large round />
            </Field>

            <Segmented value={cadence} onChange={setCadence} options={CADENCE} />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={t("Jatuh tempo berikutnya")}>
                <DateField name="next_due" label={t("Jatuh tempo berikutnya")} today={today} defaultValue={bill.next_due} max={null} round />
              </Field>

              <Field label={t("Pengingat")}>
                <Picker
                  name="remind_days"
                  label={t("Pengingat")}
                  defaultValue={String(bill.remind_days)}
                  round
                  options={[0, 1, 2, 3, 5, 7, 14].map((n) => ({
                    value: String(n),
                    label: n === 0 ? "Pada hari H" : `${n} hari sebelumnya`,
                  }))}
                />
              </Field>

              <Field label={t("Bayar dari")}>
                <Picker
                  name="wallet_id"
                  label={t("Bayar dari")}
                  placeholder="Pilih dompet"
                  defaultValue={bill.wallet_id}
                  round
                  options={walletOptions}
                />
              </Field>

              <Field label={t("Kategori")}>
                <Picker
                  name="category_id"
                  label={t("Kategori")}
                  placeholder="Pilih kategori"
                  value={categoryId}
                  onChange={setCategoryId}
                  round
                  options={categories.map((c) => ({ value: c.id, label: c.name, icon: c.icon }))}
                />
              </Field>
            </div>

            <Check
              checked={autoDebit}
              onChange={setAutoDebit}
              hint="Pengeluaran dicatat otomatis dari dompet di atas pada hari jatuh tempo."
            >
              {t("Auto debet")}
            </Check>

            <FormError message={editState.error} />
          </div>
        ) : (
          <>
            <div>
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-[24px] leading-[1.15] sm:text-[28px]">{bill.name}</h3>
                {onBack && (
                  <span
                    className="mt-1 inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-inset px-2.5 text-[12px] font-semibold"
                    style={{ color: hero.badgeColor }}
                  >
                    <Icon name={hero.icon} className="text-[14px]" filled />
                    {dueLabel(s, t)}
                  </span>
                )}
              </div>
              <Money value={bill.amount} className="font-display mt-2 block text-[24px] leading-tight sm:text-[28px]" />
              <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-on-surface-variant tabular-nums">
                <span>{t(CADENCE_LABEL[bill.cadence])}</span>
                <span aria-hidden="true">·</span>
                <span>{every(bill, locale)}</span>
                {bill.auto_debit && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-primary">{t("Auto debet aktif")}</span>
                  </>
                )}
              </p>
              {error && <p className="mt-2 text-[13px] text-negative">{error}</p>}
            </div>

            {/* Phones: inline Lewati/Bayar actions when rendered inside the card container (not a full-screen dialog) */}
            {onBack && !footer && (
              <div className="flex items-center gap-2.5">
                <Button variant="tonal" size="md" className="flex-1" onClick={skip} disabled={pending}>
                  <Icon name="skip_next" className="text-[18px]" /> {t("Lewati")}
                </Button>
                <PayBillButton bill={bill} wallets={wallets} size="md" variant="primary" className="flex-1" />
              </div>
            )}

            {/* Boxed info tiles (matching Goals' stat cards) */}
            <dl className="grid grid-cols-2 gap-2.5">
              {info.map(([k, v]) => (
                <div key={k} className="rounded-[16px] bg-inset px-4 py-3">
                  <dt className="text-[12px] text-on-surface-variant">{k}</dt>
                  <dd className="mt-1 truncate text-[14px] font-semibold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </>
        )}

        {/* Payment history */}
        <section className={editing ? "pointer-events-none opacity-50" : ""}>
          <div className="mb-2 flex items-baseline justify-between px-1">
            <h3 className="text-[15px] font-semibold">{t("Riwayat pembayaran")}</h3>
            {history.length > 0 && (
              <span className="text-[12px] text-on-surface-variant tabular-nums">{t("{n} pembayaran", { n: history.length })}</span>
            )}
          </div>
          {history.length === 0 ? (
            <p className="rounded-[20px] bg-inset px-4 py-6 text-center text-[14px] text-on-surface-variant">
              {t("Belum ada pembayaran tercatat. Tekan Bayar saat tagihan lunas agar riwayat muncul di sini.")}
            </p>
          ) : (
            <ul className="divide-y divide-outline overflow-hidden rounded-[20px] bg-inset">
              {history.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-positive-container text-positive">
                    <Icon name="check" className="text-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-medium tabular-nums">
                      {fmt(locale, wibDate(p.occurred_at), { weekday: "short", day: "numeric", month: "long", year: "numeric" })}
                    </p>
                    <p className="truncate text-[13px] text-on-surface-variant">{walletName(p.wallet_id)}</p>
                  </div>
                  <Money value={p.amount} className="text-[15px] font-semibold" />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );

  return (
    <motion.div
      key={bill.id}
      initial={{ opacity: 0.92 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3, ease: EASE }}
    >
      {dialog}
      {mobileCta}
      {editing ? (
        <form id={formId} method="post" onSubmit={onSubmit}>
          <input type="hidden" name="id" value={bill.id} />
          <input type="hidden" name="icon" value={selectedIcon} />
          <input type="hidden" name="logo_url" value={logoUrl} />
          <input type="hidden" name="cover_url" value={coverUrl} />
          <input type="hidden" name="cadence" value={cadence} />
          <input type="hidden" name="auto_debit" value={autoDebit ? "1" : "0"} />
          {content}
        </form>
      ) : (
        content
      )}
    </motion.div>
  );
}
