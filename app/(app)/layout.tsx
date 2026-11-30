import { cookies } from "next/headers";
import { AccountMenu } from "@/components/shell/AccountMenu";
import { AppShell } from "@/components/shell/Nav";
import { PrivacyProvider } from "@/components/ui/Privacy";
import { ProfileCard } from "@/components/shell/ProfileCard";
import { HIDE_BALANCE_COOKIE } from "@/components/shell/prefs";
import { Notifications } from "@/components/shell/Notifications";
import { QuickAdd } from "@/components/shell/QuickAdd";
import { PetDock } from "@/components/pet/PetDock";
import { Warmup } from "@/components/shell/Warmup";
import { DefaultWalletProvider } from "@/components/wallets/DefaultWallet";
import { localeOf, makeT } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import { monthLabel } from "@/lib/budget";
import { processAutoDebits } from "@/lib/auto-debit";
import { buildNotifications } from "@/lib/notifications";
import { getPlanningState } from "@/lib/planning";
import { getCategories, getDefaultWalletId, getProfile, getWallets } from "@/lib/queries";
import { requireUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { supabase, user } = await requireUser();
  // Auto-debit bills that came due are recorded first, so everything below already includes them.
  await processAutoDebits(supabase, user.id);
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

  // The eye next to the total balance hides every balance; the choice is kept in a cookie.
  const hideBalances = (await cookies()).get(HIDE_BALANCE_COOKIE)?.value === "1";
  return (
    <PrivacyProvider initial={hideBalances}>
      <Warmup />
      <PetDock />
      <DefaultWalletProvider id={defaultWallet}>
        <QuickAdd wallets={wallets} categories={categories} budgetPeriod={budgetPeriod}>
          <AppShell
            bell={bell}
            account={<AccountMenu profile={profile} />}
            profile={<ProfileCard profile={profile} wallets={wallets} notices={noticeProps} />}
          >
            {children}
          </AppShell>
        </QuickAdd>
      </DefaultWalletProvider>
    </PrivacyProvider>
  );
}
