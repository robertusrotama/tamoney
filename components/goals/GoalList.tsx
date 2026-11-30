"use client";

import { motion } from "motion/react";
import { useContext, useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useLocale, useT } from "@/components/I18n";
import { AmountInput, withDots } from "@/components/ui/AmountInput";
import { Button, IconButton } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { DateField } from "@/components/ui/DateField";
import { DialogFooter } from "@/components/ui/Dialog";
import { Field, FormError, Input } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { Picker } from "@/components/ui/Picker";
import { useFormDone } from "@/components/ui/useFormDone";
import { WALLET_ICON } from "@/components/wallets/style";
import { saveGoal, setGoalArchived } from "@/lib/actions/goals";
import { resolveBankLogo } from "@/lib/bank-logo-match";
import { goalSign, periodNeed, type GoalStatus, type GoalTx, type GoalWithProgress } from "@/lib/goals";
import { parseRupiah } from "@/lib/money";
import { wibDate } from "@/lib/reports";
import { GOAL_ICON_QUERY, type UnsplashPhoto } from "@/lib/unsplash";
import type { Goal, Wallet } from "@/lib/types";
import { CoverPicker } from "./CoverPicker";
import { GoalMoneyButton } from "./GoalMoney";

// WCAG AA verified fallback surfaces (>= 5.6:1 with white text) + high-contrast badge colors on white pill.
const HERO: Record<GoalStatus, { bg: string; label: string; icon: string; badgeColor: string }> = {
  sesuai: { bg: "#2e5b9a", label: "Sesuai rencana", icon: "check_circle", badgeColor: "#1d4ed8" },
  tertinggal: { bg: "#9a4b12", label: "Tertinggal", icon: "warning", badgeColor: "#b45309" },
  tercapai: { bg: "#236b43", label: "Tercapai", icon: "check_circle", badgeColor: "#1a7f3c" },
};

const EASE = [0.22, 1, 0.36, 1] as const;

const monthsLeft = (today: string, due: string) => {
  const [y1, m1] = today.split("-").map(Number);
  const [y2, m2] = due.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
};
const fmtDate = (d: string, locale: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...opts, timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

// Client-side cache for legacy goals that don't have a persisted cover_url yet,
// so the list card and detail hero share the exact same Unsplash photo without re-fetching.
const coverCache = new Map<string, string>();
const pendingCovers = new Map<string, Promise<string | null>>();

async function resolveFallbackCover(goal: Pick<GoalWithProgress, "id" | "name" | "icon">): Promise<string | null> {
  const existing = pendingCovers.get(goal.id);
  if (existing) return existing;

  const task = (async () => {
    const queries = [goal.name.trim(), GOAL_ICON_QUERY[goal.icon] ?? "minimalist landscape"].filter(Boolean);
    for (const q of queries) {
      try {
        const res = await fetch(`/api/unsplash?q=${encodeURIComponent(q)}&per_page=1`);
        if (!res.ok) continue;
        const data = (await res.json()) as { photos?: UnsplashPhoto[] };
        if (data.photos?.[0]?.url) {
          coverCache.set(goal.id, data.photos[0].url);
          return data.photos[0].url;
        }
      } catch {
        return null;
      }
    }
    return null;
  })();

  pendingCovers.set(goal.id, task);
  const url = await task;
  pendingCovers.delete(goal.id);
  return url;
}

/** Returns the goal's persisted Unsplash cover URL, or resolves one on the fly for legacy goals. */
function useGoalCover(goal: Pick<GoalWithProgress, "id" | "name" | "icon" | "cover_url">): string | null {
  const [fallback, setFallback] = useState<string | null>(() => coverCache.get(goal.id) ?? null);

  useEffect(() => {
    if (goal.cover_url) return;
    const cached = coverCache.get(goal.id);
    if (cached) {
      setFallback(cached);
      return;
    }
    let alive = true;
    void resolveFallbackCover(goal).then((url) => {
      if (alive && url) setFallback(url);
    });
    return () => {
      alive = false;
    };
  }, [goal.id, goal.name, goal.icon, goal.cover_url]);

  return goal.cover_url ?? fallback;
}

/** Full-bleed photo layer with progressive bottom blur + dark gradient scrim for legible white text. */
function PhotoBackdrop({ src, alt, fallbackBg }: { src: string | null; alt: string; fallbackBg: string }) {
  return (
    <>
      <div className="absolute inset-0 -z-20" style={{ backgroundColor: fallbackBg }} />
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className="pointer-events-none absolute inset-0 -z-20 size-full object-cover"
        />
      )}
      {/* Progressive blur: crisp photo on top melting smoothly into a frosted bottom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[66%] backdrop-blur-[18px]"
        style={{
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 36%, black 70%, black 100%)",
          maskImage: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 36%, black 70%, black 100%)",
        }}
      />
      {/* Dark gradient scrim for WCAG AA+ white text contrast regardless of photo brightness */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "linear-gradient(to top, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.48) 44%, rgba(0,0,0,0.12) 72%, rgba(0,0,0,0.22) 100%)",
        }}
      />
    </>
  );
}

/** Photographic goal card for the left column list: full-bleed Unsplash cover, top-right status pill, blurry bottom summary. */
export function GoalPhotoCard({
  goal,
  active,
  onPick,
}: {
  goal: GoalWithProgress;
  active: boolean;
  onPick: () => void;
}) {
  const t = useT();
  const cover = useGoalCover(goal);
  const hero = HERO[goal.status];
  const ratio = goal.target > 0 ? Math.min(1, Math.max(0, goal.saved / goal.target)) : 0;
  const pct = goal.target > 0 ? Math.min(100, Math.max(0, Math.round((goal.saved / goal.target) * 100))) : 0;

  return (
    <motion.button
      type="button"
      onClick={onPick}
      aria-pressed={active}
      aria-label={goal.name}
      whileTap={{ scale: 0.98 }}
      transition={{ type: "spring", bounce: 0, duration: 0.3 }}
      data-cursor="block"
      className={`group relative isolate flex h-[240px] w-full flex-col justify-between overflow-hidden rounded-[28px] p-3.5 text-left text-white outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card md:h-[256px] md:p-4 ${
        active ? "md:ring-2 md:ring-primary md:ring-offset-2 md:ring-offset-card" : ""
      }`}
    >
      <PhotoBackdrop src={cover} alt="" fallbackBg={hero.bg} />

      {/* Top row: status pill in top-right (matching reference card) */}
      <div className="flex items-start justify-end">
        <span
          className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-white px-2 text-[11px] font-semibold shadow-pop"
          style={{ color: hero.badgeColor }}
        >
          <Icon name={hero.icon} className="text-[13px]" filled />
          {t(hero.label)}
        </span>
      </div>

      {/* Bottom blurry overlay: title + target + progress */}
      <div className="space-y-1.5">
        <div>
          <h3 className="line-clamp-2 text-[18px] leading-tight font-bold tracking-[-0.02em] text-white md:text-[19px]">
            {goal.name}
          </h3>
          <Money value={goal.target} className="mt-0.5 block text-[13px] font-semibold text-white/90" />
        </div>
        <div className="flex items-center justify-between gap-2 text-[12px] text-white/85 tabular-nums">
          <Money value={goal.saved} className="truncate font-semibold text-white" />
          <span className="shrink-0 font-semibold text-white">{pct}%</span>
        </div>
        <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-white/25">
          <motion.div
            className="h-full rounded-full bg-white"
            style={{ originX: 0 }}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: ratio }}
            transition={{ duration: 0.7, ease: EASE }}
          />
        </div>
      </div>
    </motion.button>
  );
}

/** Progress ring; the arc grows with a transform-free pathLength animation. */
export function Ring({ value, size = 64, children }: { value: number; size?: number; children?: React.ReactNode }) {
  const r = (size - 8) / 2;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={6} className="stroke-surface-dim" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={6}
          strokeLinecap="round"
          className={value >= 1 ? "stroke-positive" : "stroke-primary"}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: Math.min(1, Math.max(0, value)) }}
          transition={{ type: "spring", bounce: 0, duration: 0.85 }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

const nextYear = (d: string) => `${Number(d.slice(0, 4)) + 1}${d.slice(4)}`;

/**
 * The picked goal in full (right column on desktop, full-screen page on phones):
 * edge-to-edge photographic header reaching the very top, overlapped by a rounded detail sheet.
 * Pressing Ubah turns the view into rounded inline inputs right in place (including live cover photo editing).
 */
export function GoalCard({
  goal,
  goalTxs = [],
  wallets,
  allWallets,
  payday,
  periodMonth,
  today,
  onBack,
}: {
  goal: GoalWithProgress;
  goalTxs?: GoalTx[];
  wallets: Wallet[];
  allWallets: Wallet[];
  payday: number;
  periodMonth: string;
  today: string;
  /** Phones: renders a floating back button over the top-left of the hero photo. */
  onBack?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [confirm, dialog] = useConfirm();
  const [pending, start] = useTransition();
  const footer = useContext(DialogFooter);
  const cover = useGoalCover(goal);

  const [editing, setEditing] = useState(false);
  const [editingCover, setEditingCover] = useState(false);
  const [coverTouched, setCoverTouched] = useState(false);
  const [name, setName] = useState(goal.name);
  const [coverUrl, setCoverUrl] = useState(goal.cover_url ?? "");
  const [target, setTarget] = useState(withDots(String(goal.target)));
  const [initial, setInitial] = useState(goal.initial_amount ? withDots(String(goal.initial_amount)) : "");
  const [hasDue, setHasDue] = useState(!!goal.due_date);
  const [due, setDue] = useState(goal.due_date ?? nextYear(today));
  const [monthly, setMonthly] = useState(goal.monthly_amount ? withDots(String(goal.monthly_amount)) : "");
  const [walletId, setWalletId] = useState(goal.wallet_id);
  const [sourceWalletId, setSourceWalletId] = useState(goal.source_wallet_id ?? "");

  const { state, pending: saving, onSubmit } = useFormDone(saveGoal, () => {
    setEditing(false);
    setEditingCover(false);
    setCoverTouched(false);
  });
  const formId = `goal-edit-${goal.id}`;

  const startEdit = () => {
    setName(goal.name);
    setCoverUrl(goal.cover_url ?? "");
    setTarget(withDots(String(goal.target)));
    setInitial(goal.initial_amount ? withDots(String(goal.initial_amount)) : "");
    setHasDue(!!goal.due_date);
    setDue(goal.due_date ?? nextYear(today));
    setMonthly(goal.monthly_amount ? withDots(String(goal.monthly_amount)) : "");
    setWalletId(goal.wallet_id);
    setSourceWalletId(goal.source_wallet_id ?? "");
    setEditingCover(false);
    setCoverTouched(false);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setEditingCover(false);
    setCoverTouched(false);
  };

  const walletName = (id: string | null) => allWallets.find((w) => w.id === id)?.name ?? t("Diarsipkan");
  const walletOptions = wallets.map((w) => ({
    value: w.id,
    label: w.name,
    icon: WALLET_ICON[w.type],
    logo: resolveBankLogo(w.logo, w.name)?.key,
  }));
  const hero = HERO[goal.status];
  const ratio = goal.target > 0 ? Math.min(1, Math.max(0, goal.saved / goal.target)) : 0;
  const pct = goal.target > 0 ? Math.min(999, Math.max(0, Math.round((goal.saved / goal.target) * 100))) : 0;
  const remaining = Math.max(0, goal.target - goal.saved);
  const periodRatio = goal.need > 0 ? Math.min(1, Math.max(0, goal.depositedThisPeriod / goal.need)) : 0;
  const history = goalTxs.filter((x) => x.goal_id === goal.id && x.kind === "transfer").slice(0, 20);
  const suggest =
    hasDue && due && parseRupiah(target)
      ? periodNeed({ ...(goal as Goal), target: parseRupiah(target) ?? 0, due_date: due, monthly_amount: null }, parseRupiah(initial) ?? 0, periodMonth, payday)
      : 0;
  const activeCover = editing ? (coverTouched ? coverUrl || null : coverUrl || cover) : cover;

  const archive = async () => {
    if (
      await confirm({
        title: t("Arsipkan {name}?", { name: goal.name }),
        message: t("Goal tidak lagi ditampilkan. Setoran yang sudah tercatat tetap ada di riwayat transfer."),
        confirmLabel: t("Arsipkan"),
        destructive: true,
      })
    )
      start(async () => void (await setGoalArchived(goal.id, true)));
  };

  const statusPill = (
    <span
      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[13px] font-semibold shadow-pop"
      style={{ backgroundColor: "#ffffff", color: hero.badgeColor }}
    >
      <Icon name={hero.icon} className="text-[15px]" filled />
      {t(hero.label)}
    </span>
  );

  // Phones: sticky CTA pinned to the bottom of the full-screen dialog (Tarik/Setor in view mode, Batal/Simpan in edit mode).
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
              <GoalMoneyButton goal={goal} wallets={wallets} mode="tarik" size="lg" variant="tonal" className="flex-1" />
              {goal.status !== "tercapai" && (
                <GoalMoneyButton goal={goal} wallets={wallets} mode="setor" size="lg" variant="primary" className="flex-1" />
              )}
            </div>
          ),
          footer,
        )
      : null;

  const content = (
    <>
      {/* Full-bleed photo header reaching the very top edge on both phones and desktop */}
      <div
        className="relative isolate flex h-72 w-full shrink-0 flex-col justify-between overflow-hidden md:h-80"
        style={{ backgroundColor: hero.bg, minHeight: 288 }}
      >
        {activeCover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={activeCover} alt={goal.name} className="pointer-events-none absolute inset-0 -z-20 size-full object-cover" />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-28"
          style={{ background: "linear-gradient(to bottom, rgba(0,0,0,0.42) 0%, transparent 100%)" }}
        />
        <div className="flex items-center justify-between gap-2 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] md:px-5 md:pt-4">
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
                {!onBack && goal.status !== "tercapai" && (
                  <GoalMoneyButton goal={goal} wallets={wallets} mode="setor" size="sm" variant="primary" className="shadow-pop" />
                )}
                {!onBack && (
                  <GoalMoneyButton
                    goal={goal}
                    wallets={wallets}
                    mode="tarik"
                    size="sm"
                    variant="outline"
                    className="border-0! bg-white! text-black! shadow-pop hover:brightness-95!"
                  />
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
                  aria-label={t("Arsipkan {name}", { name: goal.name })}
                  onClick={archive}
                  disabled={pending}
                  tone="inherit"
                  className="size-8! bg-white text-black shadow-pop hover:bg-white/90"
                >
                  <Icon name="archive" className="text-[17px]" />
                </IconButton>
              </>
            )}
          </div>
        </div>

        {editing && (
          <div className="flex justify-end px-4 pb-11 md:px-5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingCover((v) => !v)}
              className="border-0! bg-white! text-black! shadow-pop hover:brightness-95!"
            >
              <Icon name="photo_camera" className="text-[16px]" />
              {editingCover ? t("Tutup cover") : t("Ganti cover")}
            </Button>
          </div>
        )}
      </div>

      {/* Overlapping rounded detail sheet */}
      <div className="relative z-10 -mt-7 space-y-5 rounded-t-[28px] bg-card px-5 pt-6 pb-6 md:px-6">
        {editing ? (
          <div className="space-y-4">
            {editingCover && (
              <div className="rounded-[20px] bg-inset p-3.5">
                <CoverPicker
                  querySeed={name}
                  icon={goal.icon}
                  coverUrl={coverUrl}
                  onChange={(url) => {
                    setCoverTouched(true);
                    setCoverUrl(url);
                  }}
                />
              </div>
            )}

            <Field label={t("Nama goal")}>
              <Input
                name="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={50}
                placeholder="Contoh: Dana Darurat, Liburan Jepang"
                className="rounded-full!"
                required
              />
            </Field>

            <Field label={t("Target")}>
              <AmountInput name="target" value={target} onChange={setTarget} large round />
            </Field>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={t("Dompet tujuan")}>
                <Picker
                  name="wallet_id"
                  label={t("Dompet tujuan")}
                  placeholder="Pilih dompet"
                  value={walletId}
                  onChange={setWalletId}
                  round
                  options={walletOptions}
                />
              </Field>

              <Field label={t("Target waktu")}>
                {hasDue ? (
                  <div className="flex min-w-0 items-center gap-1.5">
                    <div className="min-w-0 flex-1">
                      <DateField name="due_date" label={t("Target waktu")} today={today} defaultValue={due} max={null} round onChange={setDue} />
                    </div>
                    <IconButton aria-label={t("Tanpa due date")} className="bg-surface-dim" onClick={() => setHasDue(false)}>
                      <Icon name="close" className="text-[18px]" />
                    </IconButton>
                  </div>
                ) : (
                  <Button type="button" variant="outline" className="w-full" onClick={() => setHasDue(true)}>
                    <Icon name="event" className="text-[18px]" /> {t("Tambah due date")}
                  </Button>
                )}
              </Field>

              <Field
                label={t("Setoran bulanan")}
                info={hasDue ? "Opsional jika ada due date — kalau kosong, TaMoney menghitungnya dari target dan due date" : "Wajib tanpa due date"}
              >
                <AmountInput name="monthly_amount" value={monthly} onChange={setMonthly} required={!hasDue} round />
                {suggest > 0 && (
                  <p className="px-2 pt-1 text-[12px] text-primary">{t("Saran: Rp {n}/bulan", { n: suggest.toLocaleString(locale) })}</p>
                )}
              </Field>

              <Field label={t("Sumber setoran")}>
                <Picker
                  name="source_wallet_id"
                  label={t("Sumber setoran")}
                  placeholder="Pilih dompet"
                  value={sourceWalletId}
                  onChange={setSourceWalletId}
                  round
                  options={walletOptions}
                />
              </Field>

              <div className="sm:col-span-2">
                <Field label={t("Sudah terkumpul")} info="Uang yang sudah ada sebelum memakai TaMoney">
                  <AmountInput name="initial_amount" value={initial} onChange={setInitial} required={false} round />
                </Field>
              </div>
            </div>

            <FormError message={state.error} />
          </div>
        ) : (
          <>
            <div>
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-[26px] leading-[1.15] font-bold tracking-[-0.025em] sm:text-[30px]">{goal.name}</h3>
                {onBack && (
                  <span
                    className="mt-1 inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-inset px-2.5 text-[12px] font-semibold"
                    style={{ color: hero.badgeColor }}
                  >
                    <Icon name={hero.icon} className="text-[14px]" filled />
                    {t(hero.label)}
                  </span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <Money value={goal.saved} className="text-[28px] leading-tight font-bold tracking-[-0.025em] sm:text-[32px]" />
                <span className={`text-[15px] font-semibold tabular-nums ${goal.status === "tercapai" ? "text-positive" : "text-primary"}`}>
                  {pct}%
                </span>
              </div>
              <div aria-hidden="true" className="mt-3 h-2 overflow-hidden rounded-full bg-surface-dim">
                <motion.div
                  className={`h-full rounded-full ${goal.status === "tercapai" ? "bg-positive" : "bg-primary"}`}
                  style={{ originX: 0 }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: ratio }}
                  transition={{ duration: 0.7, ease: EASE }}
                />
              </div>
              <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-[13px] text-on-surface-variant tabular-nums">
                <span>{t("dari")}</span>
                <Money value={goal.target} className="font-medium text-on-surface" />
                {remaining > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t("Sisa target")} <Money value={remaining} className="font-medium text-on-surface" />
                    </span>
                  </>
                )}
              </p>
            </div>

            {/* Stat tiles (matching reference's compact info cards) */}
            <dl className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[16px] bg-inset px-4 py-3">
                <dt className="text-[12px] text-on-surface-variant">{t("Dompet tujuan")}</dt>
                <dd className="mt-1 truncate text-[15px] font-semibold">{walletName(goal.wallet_id)}</dd>
              </div>
              {goal.due_date && (
                <div className="rounded-[16px] bg-inset px-4 py-3">
                  <dt className="text-[12px] text-on-surface-variant">{t("Target waktu")}</dt>
                  <dd className="mt-1 truncate text-[15px] font-semibold tabular-nums">
                    {fmtDate(goal.due_date, locale, { month: "short", year: "numeric" })}
                    <span className="ml-1 text-[13px] font-normal text-on-surface-variant">
                      {goal.due_date >= today
                        ? `· ${t("{n} bln lagi", { n: Math.max(0, monthsLeft(today, goal.due_date)) })}`
                        : `· ${t("Lewat")}`}
                    </span>
                  </dd>
                </div>
              )}
              {goal.status !== "tercapai" && goal.need > 0 && (
                <div className="col-span-2 rounded-[16px] bg-inset px-4 py-3">
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-[12px] text-on-surface-variant">{t("Setoran bulan ini")}</dt>
                    <dd className="text-right text-[14px] font-semibold tabular-nums">
                      <Money value={goal.depositedThisPeriod} />{" "}
                      <span className="font-normal text-on-surface-variant">/ <Money value={goal.need} /></span>
                    </dd>
                  </div>
                  <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-on-surface/10">
                    <motion.div
                      className="h-full rounded-full bg-primary"
                      style={{ originX: 0 }}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: periodRatio }}
                      transition={{ duration: 0.65, ease: EASE }}
                    />
                  </div>
                </div>
              )}
              {goal.initial_amount > 0 && (
                <div className="col-span-2 flex items-baseline justify-between gap-4 rounded-[16px] bg-inset px-4 py-3 text-[14px]">
                  <dt className="text-on-surface-variant">{t("Saldo awal")}</dt>
                  <dd className="text-right font-semibold tabular-nums">
                    <Money value={goal.initial_amount} />
                  </dd>
                </div>
              )}
            </dl>
          </>
        )}

        {/* Real deposit/withdrawal history */}
        <section className={editing ? "pointer-events-none opacity-50" : ""}>
          <div className="mb-2 flex items-baseline justify-between px-1">
            <h3 className="text-[15px] font-semibold">{t("Riwayat setoran")}</h3>
            {history.length > 0 && (
              <span className="text-[12px] text-on-surface-variant tabular-nums">{t("{n} transaksi", { n: history.length })}</span>
            )}
          </div>
          {history.length === 0 ? (
            <p className="rounded-[20px] bg-inset px-4 py-6 text-center text-[14px] text-on-surface-variant">
              {t("Belum ada setoran tercatat. Tekan Setor untuk mulai menabung ke goal ini.")}
            </p>
          ) : (
            <ul className="divide-y divide-outline overflow-hidden rounded-[20px] bg-inset">
              {history.map((x, idx) => {
                const sign = goalSign(x, goal.wallet_id);
                const deposit = sign >= 0;
                const otherWallet = deposit ? walletName(x.wallet_id) : walletName(x.to_wallet_id);
                return (
                  <li key={x.id ?? `${x.occurred_at}-${idx}`} className="flex items-center gap-3 px-4 py-3">
                    <span
                      className={`flex size-9 shrink-0 items-center justify-center rounded-full ${
                        deposit ? "bg-positive-container text-positive" : "bg-warning-container text-warning"
                      }`}
                    >
                      <Icon name={deposit ? "arrow_downward" : "arrow_upward"} className="text-[18px]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">
                        {deposit ? t("Setor") : t("Tarik")} · {fmtDate(wibDate(x.occurred_at), locale, { day: "numeric", month: "short", year: "numeric" })}
                      </p>
                      <p className="truncate text-[13px] text-on-surface-variant">
                        {x.wallet_id === x.to_wallet_id ? walletName(x.wallet_id) : `${deposit ? t("Dari") : t("Ke")} ${otherWallet}`}
                      </p>
                    </div>
                    <Money value={deposit ? x.amount : -x.amount} sign="plus" className={`text-[15px] font-semibold ${deposit ? "text-positive" : "text-on-surface"}`} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );

  return (
    <motion.div
      key={goal.id}
      initial={{ opacity: 0.92 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3, ease: EASE }}
    >
      {dialog}
      {mobileCta}
      {editing ? (
        <form id={formId} method="post" onSubmit={onSubmit}>
          <input type="hidden" name="id" value={goal.id} />
          <input type="hidden" name="icon" value={goal.icon} />
          <input type="hidden" name="cover_url" value={coverUrl} />
          {content}
        </form>
      ) : (
        content
      )}
    </motion.div>
  );
}
