import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { DefaultWalletPicker, LangPicker, PasswordForm, ProfileForm, SignOutButton, ThemePicker, UsernameForm } from "@/components/settings/AccountSettings";
import { THEME_COOKIE, type Theme } from "@/components/shell/prefs";
import { Icon } from "@/components/ui/Icon";
import { localeOf, LANG_COOKIE, asLang } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { getPlanningState } from "@/lib/planning";
import { getDefaultWalletId, getProfile, getUsername, getWallets } from "@/lib/queries";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pengaturan · TaMoney" };

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-1 px-1 text-[20px] font-bold tracking-[-0.01em]">{title}</h2>
      {hint && <p className="mb-3 px-1 text-[15px] text-on-surface-variant">{hint}</p>}
      {!hint && <div className="mb-2" />}
      {children}
    </section>
  );
}

export default async function PengaturanPage() {
  const { supabase, user } = await requireUser();
  const [s, profile, username, cookieStore, t, wallets, defaultWallet, inbox] = await Promise.all([
    getPlanningState(supabase),
    getProfile(supabase, user.email),
    getUsername(supabase),
    cookies(),
    getT(),
    getWallets(supabase),
    getDefaultWalletId(supabase),
    supabase.from("bank_inbox").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  const pendingInbox = inbox.count ?? 0;
  const theme = (cookieStore.get(THEME_COOKIE)?.value ?? "system") as Theme;
  const lang = asLang(cookieStore.get(LANG_COOKIE)?.value);

  return (
    <div className="max-w-4xl space-y-10">
      <h1 className="large-title px-1">{t("Pengaturan")}</h1>

      <Section title={t("Profil")} hint={t("Pilih avatar emoji dan warnanya — tanpa foto.")}>
        <ProfileForm profile={profile} />
      </Section>

      <Section title={t("Akun")}>
        <div className="space-y-3">
          <UsernameForm username={username} />
          <PasswordForm email={user.email} />
        </div>
      </Section>

      <Section title={t("Tampilan")}>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-card px-4 py-3">
            <div>
              <p className="text-[17px]">{t("Tema")}</p>
              <p className="text-[13px] text-on-surface-variant">{t("Sistem mengikuti pengaturan perangkat")}</p>
            </div>
            <div className="w-full sm:w-72">
              <ThemePicker initial={theme} />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-card px-4 py-3">
            <div>
              <p className="text-[17px]">{t("Bahasa")}</p>
              <p className="text-[13px] text-on-surface-variant">{t("Nama dompet dan kategori tidak ikut berubah.")}</p>
            </div>
            <div className="w-full sm:w-72">
              <LangPicker initial={lang} />
            </div>
          </div>
        </div>
      </Section>

      <Section title={t("Transaksi")}>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-card px-4 py-3">
          <div>
            <p className="text-[17px]">{t("Dompet default")}</p>
            <p className="text-[13px] text-on-surface-variant">{t("Dipilih otomatis saat mencatat pengeluaran, pemasukan, dan transfer")}</p>
          </div>
          <div className="w-full sm:w-72">
            <DefaultWalletPicker wallets={wallets} initial={defaultWallet} />
          </div>
        </div>
      </Section>

      <Section title="Budget">
        <Link href="/pengaturan/budget" className="flex items-center gap-3 rounded-[14px] bg-card px-4 py-3 hover:bg-surface-dim">
          <span className="flex size-9 items-center justify-center rounded-[10px] bg-primary-container text-primary">
            <Icon name="pie_chart" className="text-[20px]" filled />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px]">{t("Persentase & pos budget")}</span>
            <span className="block truncate text-[13px] text-on-surface-variant">
              {t("Gajian tanggal {payday} · {n} pos · Tabungan {pct}%", {
                payday: s.payday,
                n: s.groups.length,
                pct: ((s.groups.find((g) => g.is_savings)?.pct_bp ?? 0) / 100).toLocaleString(localeOf(lang)),
              })}
            </span>
          </span>
          <Icon name="chevron_right" className="text-[20px] text-on-surface-variant" />
        </Link>
      </Section>

      <Section title={t("Lainnya")}>
        <div className="space-y-3">
          <Link href="/pintasan" className="flex items-center gap-3 rounded-[14px] bg-card px-4 py-3 hover:bg-surface-dim">
            <span className="flex size-9 items-center justify-center rounded-[10px] bg-primary-container text-primary">
              <Icon name="bolt" className="text-[20px]" filled />
            </span>
            <span className="flex-1">
              <span className="block text-[17px]">{t("Pintasan iPhone")}</span>
              <span className="text-[13px] text-on-surface-variant">{t("Catat transaksi dari Shortcut dan Siri")}</span>
            </span>
            <Icon name="chevron_right" className="text-[20px] text-on-surface-variant" />
          </Link>
          <Link href="/pintasan/inbox" className="flex items-center gap-3 rounded-[14px] bg-card px-4 py-3 hover:bg-surface-dim">
            <span className="flex size-9 items-center justify-center rounded-[10px] bg-primary-container text-primary">
              <Icon name="inbox" className="text-[20px]" filled />
            </span>
            <span className="flex-1">
              <span className="block text-[17px]">{t("Perlu ditinjau")}</span>
              <span className="text-[13px] text-on-surface-variant">{t("Transaksi dari email bank")}</span>
            </span>
            {pendingInbox ? <span className="rounded-full bg-primary px-2 py-0.5 text-[13px] font-semibold text-white tabular-nums">{pendingInbox}</span> : null}
            <Icon name="chevron_right" className="text-[20px] text-on-surface-variant" />
          </Link>
          <SignOutButton />
        </div>
      </Section>
    </div>
  );
}
