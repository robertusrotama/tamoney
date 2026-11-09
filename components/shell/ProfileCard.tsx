import { Avatar, type Profile } from "@/components/ui/Avatar";
import { Money } from "@/components/ui/Money";
import { ProfileAccordion } from "./ProfileAccordion";
import type { Props as NoticeProps } from "./Notifications";
import type { Wallet } from "@/lib/types";
import { totalBalance } from "@/lib/wallet-groups";
import { T } from "@/components/I18n";

/** Who you are and what you have: the card under the nav on Riwayat, Rencana and Dompet. It opens into Pengaturan and Keluar. Loans never count toward the total. */
export function ProfileCard({ profile, wallets, notices }: { profile: Profile; wallets: Wallet[]; notices: NoticeProps }) {
  return (
    <ProfileAccordion
      name={profile.display_name}
      notices={notices}
      avatar={
        <>
          <span className="md:hidden">
            <Avatar profile={profile} size={72} square />
          </span>
          <span className="hidden md:block">
            <Avatar profile={profile} size={100} square />
          </span>
        </>
      }
    >
      <h1 className="truncate text-[20px] tracking-[-0.03em] md:text-[24px]">{profile.display_name}</h1>
      <p className="sr-only">
        <T k="Saldo total" />
      </p>
      <Money
        value={totalBalance(wallets)}
        sensitive
        className="block text-[30px] leading-[1.2] font-medium tracking-[-0.03em] whitespace-nowrap md:text-[40px]"
      />
    </ProfileAccordion>
  );
}
