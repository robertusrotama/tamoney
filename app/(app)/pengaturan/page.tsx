import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { DefaultWalletPicker, LangPicker, PasswordForm, ProfileForm, ThemePicker, UsernameForm } from "@/components/settings/AccountSettings";
import { CategorySettings } from "@/components/settings/CategorySettings";
import { BudgetSettings } from "@/components/settings/BudgetSettings";
import { SettingsView } from "@/components/settings/SettingsView";
import { THEME_COOKIE, type Theme } from "@/components/shell/prefs";
import { Icon } from "@/components/ui/Icon";
import { LANG_COOKIE, asLang } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { getPlanningState } from "@/lib/planning";
import { getCategories, getDefaultWalletId, getProfile, getUsername, getWallets } from "@/lib/queries";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pengaturan · TaMoney" };

/** The settings of one category: a grouped list on the inset surface of the right-hand card. */
function Group({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-outline overflow-hidden rounded-[14px] bg-inset">{children}</div>;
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
    <Link href={href} data-cursor="block" className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-on-surface/5 active:bg-on-surface/10 focus-visible:bg-on-surface/5 focus-visible:outline-none">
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
  const [s, profile, username, cookieStore, t, wallets, defaultWallet, categories] = await Promise.all([
    getPlanningState(supabase),
    getProfile(supabase, user.email),
    getUsername(supabase),
    cookies(),
    getT(),
    getWallets(supabase),
    getDefaultWalletId(supabase),
    getCategories(supabase),
  ]);
  const theme = (cookieStore.get(THEME_COOKIE)?.value ?? "system") as Theme;
  const lang = asLang(cookieStore.get(LANG_COOKIE)?.value);

  return (
    <SettingsView
      panes={{
        akun: (
          <Group>
            <ProfileForm profile={profile} />
            <UsernameForm username={username} />
            <PasswordForm email={user.email} />
          </Group>
        ),
        tampilan: (
          <Group>
            <Row label={t("Tema")} hint={t("Sistem mengikuti pengaturan perangkat")}>
              <ThemePicker initial={theme} />
            </Row>
          </Group>
        ),
        bahasa: (
          <Group>
            <Row label={t("Bahasa")} hint={t("Nama dompet dan kategori tidak ikut berubah.")}>
              <LangPicker initial={lang} />
            </Row>
          </Group>
        ),
        transaksi: (
          <Group>
            <Row label={t("Dompet default")} hint={t("Dipilih otomatis saat mencatat pengeluaran, pemasukan, dan transfer")}>
              <DefaultWalletPicker wallets={wallets} initial={defaultWallet} />
            </Row>
          </Group>
        ),
        kategori: <CategorySettings categories={categories} />,
        budget: (
          <div className="space-y-4">
            <p className="px-1 text-[15px] text-on-surface-variant">
              {t(
                "Persentase gaji per pos dan kategori yang masuk ke tiap pos. Berlaku untuk gaji berikutnya; periode berjalan diubah lewat “Ubah alokasi” di Budget.",
              )}
            </p>
            <BudgetSettings
              groups={s.groups}
              categories={categories.filter((c) => c.kind === "expense")}
              payday={s.payday}
              salary={s.periods.at(-1)?.salary ?? 12_000_000}
            />
          </div>
        ),
        pintasan: (
          <Group>
            <LinkRow href="/pintasan" icon="bolt" title={t("Pintasan iPhone")} hint={t("Catat transaksi dari Shortcut dan Siri")} />
          </Group>
        ),
      }}
    />
  );
}
