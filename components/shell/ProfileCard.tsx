import { Avatar, type Profile } from "@/components/ui/Avatar";
import { Money } from "@/components/ui/Money";
import { BellSlot } from "./Nav";
import { UserMenu } from "./UserMenu";
import { BalanceEye } from "@/components/ui/Privacy";
import type { Wallet } from "@/lib/types";
import { totalBalance } from "@/lib/wallet-groups";
import { T } from "@/components/I18n";

/** Who you are and what you have: the card under the nav on Riwayat and Dompet. Loans never count toward the total. */
export function ProfileCard({ profile, email, wallets }: { profile: Profile; email: string; wallets: Wallet[] }) {
  return (
    <section className="flex items-center gap-4 rounded-[24px] bg-card p-5 md:p-6">
      {/* phones have no top bar: the photo opens the account menu (desktop has it in the nav card) */}
      <span className="md:hidden">
        <UserMenu profile={profile} email={email} size={72} square />
      </span>
      <span className="hidden md:block">
        <Avatar profile={profile} size={100} square />
      </span>
      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <h1 className="truncate text-[20px] tracking-[-0.03em] md:text-[24px]">{profile.display_name}</h1>
          <BalanceEye className="-my-2" />
          <BellSlot />
        </div>
        <p className="sr-only">
          <T k="Saldo total" />
        </p>
        <Money
          value={totalBalance(wallets)}
          sensitive
          className="block text-[30px] leading-[1.2] font-medium tracking-[-0.03em] whitespace-nowrap md:text-[40px]"
        />
      </div>
    </section>
  );
}
