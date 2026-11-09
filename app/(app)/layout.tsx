import { AppShell, NavCard } from "@/components/shell/Nav";
import { PrivacyProvider } from "@/components/ui/Privacy";
import { ProfileCard } from "@/components/shell/ProfileCard";
import { Notifications } from "@/components/shell/Notifications";
import { QuickAdd } from "@/components/shell/QuickAdd";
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
  // Auto-debit bills that came due are recorded first, so everything below already includes them.
  await supabase.rpc("process_auto_debits");
  const [wallets, categories, plan, profile, dismissed, defaultWallet] = await Promise.all([
    getWallets(supabase),
    getCategories(supabase),
    getPlanningState(supabase),
    getProfile(supabase, user.email),
    supabase.from("notification_dismissals").select("notice_id"),
    getDefaultWalletId(supabase),
  ]);
  const lang = await getLang();
  const budgetPeriod = plan.current ? { id: plan.current.period.id, label: monthLabel(plan.current.period.month, localeOf(lang)) } : undefined;
  const hidden = new Set(dismissed.data?.map((d) => d.notice_id));
  const notices = buildNotifications(plan, plan.today, Object.fromEntries(wallets.map((w) => [w.id, w.name])), makeT(lang), localeOf(lang)).filter(
    (n) => !hidden.has(n.id),
  );

  // One bell: in the profile card on the framed pages (Riwayat, Rencana, Dompet; opens an accordion), in the nav card elsewhere (a popup).
  const noticeProps = { notices, bills: plan.bills, goals: plan.goals, wallets, owed: plan.owed };
  const bell = <Notifications {...noticeProps} />;

  // Balances are always shown: the eye toggle is gone from the profile card, so a leftover hide_bal cookie must not mask them.
  return (
    <PrivacyProvider initial={false}>
      <Warmup />
      <DefaultWalletProvider id={defaultWallet}>
        <QuickAdd wallets={wallets} categories={categories} budgetPeriod={budgetPeriod}>
          <AppShell
            nav={<NavCard bell={bell} />}
            profile={<ProfileCard profile={profile} wallets={wallets} notices={noticeProps} />}
          >
            {children}
          </AppShell>
        </QuickAdd>
      </DefaultWalletProvider>
    </PrivacyProvider>
  );
}
