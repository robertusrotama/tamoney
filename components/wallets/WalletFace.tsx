import { T } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { resolveBankLogo } from "@/lib/bank-logo-match";
import type { CardNetwork } from "@/lib/card-network";
import { pctLabel, plPercent } from "@/lib/portfolio";
import { WALLET_TYPE_LABEL, type WalletType } from "@/lib/types";
import { isLoan, loanUsage } from "@/lib/wallet-groups";
import { BankLogo } from "./BankLogo";
import { WALLET_ICON, cardInk, cardStyle } from "./style";

export const CARD_H = 207; // px; the stack's overlap math (52px of each card shows) depends on a fixed card height

type Face = {
  name: string;
  type: WalletType;
  balance: number;
  color?: string | null;
  pattern?: string | null;
  logo?: string | null;
  credit_limit?: number | null;
  /** Investasi Aktif: what the positions cost (`balance` is what they are worth now). */
  invested?: number | null;
};
type CardLine = { number: string; expiry?: string; holder?: string };

const shell = "relative overflow-hidden rounded-[16px] shadow-[0_-1px_0_rgb(255_255_255/0.25)_inset,0_10px_30px_-12px_rgb(0_0_0/0.5)]";
const pill = "rounded-full px-3 py-1 text-[13.5px] font-semibold leading-none";

// VISA is white and the face is dark; on the one light card colour (yellow) it is turned black like the text.
function NetworkLogo({ network, dark, className = "" }: { network: CardNetwork; dark: boolean; className?: string }) {
  return network === "visa" ? (
    <img src="/logos/visa.svg" alt="Visa" width={64} height={21} draggable={false} className={`${dark ? "brightness-0" : ""} ${className}`} />
  ) : (
    <img src="/logos/mastercard.svg" alt="Mastercard" width={38} height={24} draggable={false} className={className} />
  );
}

/**
 * The card's back: magnetic stripe, holder, number and expiry, and the network logo.
 * Same colour, pattern and size as the front so the two read as one card turned over.
 */
export function WalletBack({ wallet, card, network, className = "" }: { wallet: Face; card: CardLine; network?: CardNetwork; className?: string }) {
  const ink = cardInk(wallet);
  return (
    <div style={{ ...cardStyle(wallet), height: CARD_H }} className={`${shell} px-5 py-4 ${ink} ${className}`}>
      <div aria-hidden className="absolute inset-x-0 top-6 h-10 bg-[#212121]" />
      <div className="absolute inset-x-5 bottom-4 flex items-end justify-between gap-3">
        <div className="min-w-0 space-y-1">
          {card.holder && <p className="truncate font-sans text-[11.5px] font-medium uppercase tracking-[0.08em] leading-snug opacity-75">{card.holder}</p>}
          <p className="font-mono text-[15px] font-medium tracking-[0.1em] leading-snug tabular-nums">{card.number}</p>
          {card.expiry && <p className="font-mono text-[12.5px] tracking-[0.06em] leading-snug tabular-nums opacity-85">{card.expiry}</p>}
        </div>
        {network && <NetworkLogo network={network} dark={ink === "text-black"} className="shrink-0" />}
      </div>
    </div>
  );
}

/** Card front: logo + name, the balance in a dark pill, then the number (or the type) and the network logo. `card` = the masked number line. */
export function WalletFace({ wallet, card, network, className = "" }: { wallet: Face; card?: CardLine; network?: CardNetwork; className?: string }) {
  const ink = cardInk(wallet);
  const dark = ink === "text-black";
  const logo = resolveBankLogo(wallet.logo, wallet.name);
  const loan = isLoan(wallet.type);
  const used = loanUsage(wallet.balance, wallet.credit_limit ?? null).used;
  // Investasi Aktif with positions: what they cost and the gain or loss against what they are worth now.
  const invested = wallet.type === "stock" && wallet.invested ? wallet.invested : null;
  const pl = invested === null ? 0 : wallet.balance - invested;
  return (
    <div style={{ ...cardStyle(wallet), height: CARD_H }} className={`${shell} flex flex-col justify-between px-5 py-4 ${ink} ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {logo ? (
            <BankLogo logo={logo.key} />
          ) : (
            <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-white/90 text-black/75">
              <Icon name={WALLET_ICON[wallet.type]} className="text-[18px]" filled />
            </span>
          )}
          <p className="truncate text-[15px] font-semibold tracking-[-0.01em]">{wallet.name}</p>
        </div>
        <p className={`${pill} shrink-0 ${dark ? "bg-black/10" : "bg-black/25"}`}>
          {loan && (
            <>
              <T k="Terpakai" />{" "}
            </>
          )}
          <Money value={loan ? used : wallet.balance} sensitive />
        </p>
      </div>
      <div className="flex items-end justify-between gap-3">
        {invested !== null ? (
          <div className="flex min-w-0 flex-col items-start gap-1">
            <p className="text-[12.5px] leading-tight opacity-80">
              <T k="Modal" /> <Money value={invested} sensitive />
            </p>
            <p className={`${pill} flex items-center gap-0.5 text-[13.5px] tabular-nums ${dark ? "bg-black/10" : "bg-black/25"}`}>
              <Icon name={pl < 0 ? "arrow_drop_down" : "arrow_drop_up"} className="-ml-1.5 text-[20px]" />
              <Money value={Math.abs(pl)} sensitive /> <span className="font-medium opacity-80">{pctLabel(Math.abs(plPercent(pl, invested) ?? 0)).replace("+", "")}</span>
            </p>
          </div>
        ) : card ? (
          <p className="min-w-0 truncate font-mono text-[15px] font-medium tracking-[0.1em] leading-tight tabular-nums">
            {card.number}
          </p>
        ) : (
          <p className="min-w-0 truncate font-sans text-[13.5px] font-medium tracking-normal leading-tight opacity-85 tabular-nums">
            {loan ? (
              wallet.credit_limit === null || wallet.credit_limit === undefined ? (
                <>
                  <T k="Limit" /> <T k="Belum diisi" />
                </>
              ) : (
                <>
                  <T k="Limit" /> <Money value={wallet.credit_limit} sensitive />
                </>
              )
            ) : (
              <T k={WALLET_TYPE_LABEL[wallet.type]} />
            )}
          </p>
        )}
        {network && <NetworkLogo network={network} dark={dark} className="shrink-0" />}
      </div>
    </div>
  );
}
