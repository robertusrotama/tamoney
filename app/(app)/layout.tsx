import { cookies } from "next/headers";
import { AppShell, NavCard } from "@/components/shell/Nav";
import { HIDE_BALANCE_COOKIE } from "@/components/shell/prefs";
import { PrivacyProvider } from "@/components/ui/Privacy";
import { ProfileCard } from "@/components/shell/ProfileCard";
import { Notifications } from "@/components/shell/Notifications";
import { QuickAdd } from "@/components/shell/QuickAdd";
import { UserMenu } from "@/components/shell/UserMenu";
import { Warmup } from "@/components/shell/Warmup";
import { DefaultWalletProvider } from "@/components/wallets/DefaultWallet";
import { localeOf, makeT } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import { monthLabel } from "@/lib/budget";
import { buildNotifications } from "@/lib/notifications";
import { getPlanningState } from "@/lib/planning";
import { getCategories, getDefaultWalletId, getProfile, getWallets } from "@/lib/queries";
import { requireUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { supabase, user } = await requireUser();
  const [wallets, categories, plan, profile, cookieStore, dismissed, defaultWallet] = await Promise.all([
    getWallets(supabase),
    getCategories(supabase),
    getPlanningState(supabase),
    getProfile(supabase, user.email),
    cookies(),
    supabase.from("notification_dismissals").select("notice_id"),
    getDefaultWalletId(supabase),
  ]);
  const lang = await getLang();
  const budgetPeriod = plan.current ? { id: plan.current.period.id, label: monthLabel(plan.current.period.month, localeOf(lang)) } : undefined;
  const hidden = new Set(dismissed.data?.map((d) => d.notice_id));
  const notices = buildNotifications(plan, plan.today, Object.fromEntries(wallets.map((w) => [w.id, w.name])), makeT(lang), localeOf(lang)).filter(
    (n) => !hidden.has(n.id),
  );

  // One bell: in the profile card on the framed pages (Riwayat, Rencana, Dompet), in the nav card elsewhere (never both at once).
  const bell = <Notifications notices={notices} bills={plan.bills} goals={plan.goals} wallets={wallets} owed={plan.owed} />;

  return (
    <PrivacyProvider initial={cookieStore.get(HIDE_BALANCE_COOKIE)?.value === "1"}>
      <Warmup />
      <DefaultWalletProvider id={defaultWallet}>
        <QuickAdd wallets={wallets} categories={categories} budgetPeriod={budgetPeriod}>
          <AppShell
            bell={bell}
            nav={<NavCard bell={bell} actions={<UserMenu profile={profile} email={user.email} />} />}
            profile={<ProfileCard profile={profile} email={user.email} wallets={wallets} />}
          >
            {children}
          </AppShell>
        </QuickAdd>
      </DefaultWalletProvider>
    </PrivacyProvider>
  );
}
