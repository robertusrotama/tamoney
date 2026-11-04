import { cookies } from "next/headers";
import { AppShell } from "@/components/shell/Nav";
import { GlassLens } from "@/components/ui/GlassLens";
import { HIDE_BALANCE_COOKIE, SIDEBAR_COOKIE } from "@/components/shell/prefs";
import { PrivacyProvider } from "@/components/ui/Privacy";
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

  return (
    <PrivacyProvider initial={cookieStore.get(HIDE_BALANCE_COOKIE)?.value === "1"}>
      <Warmup />
      <DefaultWalletProvider id={defaultWallet}>
        <AppShell
          initialCollapsed={cookieStore.get(SIDEBAR_COOKIE)?.value === "1"}
          header={
            <header className="sticky top-0 z-30 flex h-[calc(4rem+env(safe-area-inset-top))] items-center justify-between gap-3 px-4 pt-[env(safe-area-inset-top)] md:justify-end md:pr-6 md:pl-0">
              <p className="glass relative z-0 flex items-center gap-2 rounded-full py-1 pr-4 pl-1.5 text-[17px] font-semibold md:hidden">
                <GlassLens surface="pill" radius={999} />
                <img src="/icons/logo.png" alt="" width={26} height={26} className="shrink-0" />
                TaMoney
              </p>
              <div className="glass relative z-0 flex items-center gap-1.5 rounded-full p-1">
                <GlassLens surface="pill" radius={999} />
                <QuickAdd wallets={wallets} categories={categories} budgetPeriod={budgetPeriod} />
                <Notifications notices={notices} bills={plan.bills} goals={plan.goals} wallets={wallets} owed={plan.owed} />
                <UserMenu profile={profile} email={user.email} />
              </div>
            </header>
          }
        >
          {children}
        </AppShell>
      </DefaultWalletProvider>
    </PrivacyProvider>
  );
}
