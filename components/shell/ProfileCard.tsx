import { Avatar, type Profile } from "@/components/ui/Avatar";
import { BalanceCard, ProfileAccordion } from "./ProfileAccordion";
import type { Props as NoticeProps } from "./Notifications";
import type { Wallet } from "@/lib/types";
import { totalBalance } from "@/lib/wallet-groups";

/** Desktop: slim total-balance card (profile & bell live in the top-right bar). Phones: full ProfileAccordion. Loans never count toward the total. */
export function ProfileCard({ profile, wallets, notices }: { profile: Profile; wallets: Wallet[]; notices: NoticeProps }) {
  const balance = totalBalance(wallets);
  return (
    <>
      <div className="hidden md:block">
        <BalanceCard balance={balance} />
      </div>
      <div className="md:hidden">
        <ProfileAccordion name={profile.display_name} balance={balance} notices={notices} avatar={<Avatar profile={profile} size={40} square />} />
      </div>
    </>
  );
}
