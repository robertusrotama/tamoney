import { Avatar, type Profile } from "@/components/ui/Avatar";
import { ProfileAccordion } from "./ProfileAccordion";
import type { Props as NoticeProps } from "./Notifications";
import type { Wallet } from "@/lib/types";
import { totalBalance } from "@/lib/wallet-groups";

/** Who you are and what you have: the card under the nav on Riwayat, Rencana and Dompet. It opens into Pengaturan and Keluar. Loans never count toward the total. */
export function ProfileCard({ profile, wallets, notices }: { profile: Profile; wallets: Wallet[]; notices: NoticeProps }) {
  return (
    <ProfileAccordion
      name={profile.display_name}
      balance={totalBalance(wallets)}
      notices={notices}
      avatar={<Avatar profile={profile} size={40} square />}
    />
  );
}
