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

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-[0.04em] text-on-surface-variant">{title}</h2>
      <div className="divide-y divide-outline overflow-hidden rounded-[14px] bg-card">{children}</div>
    </section>
  );
}

/** A setting: label + hint on the left, its control on the right (below on phones). */
function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="text-[17px]">{label}</p>
        {hint && <p className="text-[13px] text-on-surface-variant">{hint}</p>}
      </div>
      <div className="w-full sm:w-72">{children}</div>
    </div>
  );
}

function LinkRow({ href, icon, title, hint }: { href: string; icon: string; title: string; hint: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-dim">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-primary-container text-primary">
        <Icon name={icon} className="text-[20px]" filled />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px]">{title}</span>
        <span className="block truncate text-[13px] text-on-surface-variant">{hint}</span>
      </span>
      <Icon name="chevron_right" className="text-[20px] text-on-surface-variant" />
    </Link>
  );
}

export default async function PengaturanPage() {
  const { supabase, user } = await requireUser();
  const [s, profile, username, cookieStore, t, wallets, defaultWallet] = await Promise.all([
    getPlanningState(supabase),
    getProfile(supabase, user.email),
    getUsername(supabase),
    cookies(),
    getT(),
    getWallets(supabase),
    getDefaultWalletId(supabase),
  ]);
  const theme = (cookieStore.get(THEME_COOKIE)?.value ?? "system") as Theme;
  const lang = asLang(cookieStore.get(LANG_COOKIE)?.value);

  return (
    <div className="max-w-4xl space-y-8">
      <h1 className="large-title px-1">{t("Pengaturan")}</h1>

      <Section title={t("Akun")}>
        <ProfileForm profile={profile} />
        <UsernameForm username={username} />
        <PasswordForm email={user.email} />
      </Section>

      <Section title={t("Bahasa")}>
        <Row label={t("Bahasa")} hint={t("Nama dompet dan kategori tidak ikut berubah.")}>
          <LangPicker initial={lang} />
        </Row>
      </Section>

      <Section title={t("Tampilan")}>
        <Row label={t("Tema")} hint={t("Sistem mengikuti pengaturan perangkat")}>
          <ThemePicker initial={theme} />
        </Row>
      </Section>

      <Section title={t("Transaksi")}>
        <Row label={t("Dompet default")} hint={t("Dipilih otomatis saat mencatat pengeluaran, pemasukan, dan transfer")}>
          <DefaultWalletPicker wallets={wallets} initial={defaultWallet} />
        </Row>
        <LinkRow
          href="/pengaturan/budget"
          icon="pie_chart"
          title={t("Persentase & pos budget")}
          hint={t("Gajian tanggal {payday} · {n} pos · Tabungan {pct}%", {
            payday: s.payday,
            n: s.groups.length,
            pct: ((s.groups.find((g) => g.is_savings)?.pct_bp ?? 0) / 100).toLocaleString(localeOf(lang)),
          })}
        />
      </Section>

      <Section title={t("Pintasan")}>
        <LinkRow href="/pintasan" icon="bolt" title={t("Pintasan iPhone")} hint={t("Catat transaksi dari Shortcut dan Siri")} />
      </Section>

      <SignOutButton />
    </div>
  );
}
