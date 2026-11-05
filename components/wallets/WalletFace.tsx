import type { ReactNode } from "react";
import { T } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { resolveBankLogo } from "@/lib/bank-logo-match";
import { WALLET_TYPE_LABEL, type WalletType } from "@/lib/types";
import { isLoan, loanUsage } from "@/lib/wallet-groups";
import { BankLogo } from "./BankLogo";
import { WALLET_ICON, cardInk, cardStyle } from "./style";

export const CARD_H = 212; // px; the stack's overlap math depends on a fixed card height

type Face = { name: string; type: WalletType; balance: number; color?: string | null; pattern?: string | null; logo?: string | null; credit_limit?: number | null };

/**
 * The card's back: magnetic stripe, a signature panel with the holder, and the number + expiry.
 * Same colour, pattern and size as the front so the two read as one flipped card.
 */
export function WalletBack({ wallet, card, className = "" }: { wallet: Face; card: { number: string; expiry?: string; holder?: string }; className?: string }) {
  const ink = cardInk(wallet);
  const muted = ink === "text-black" ? "text-black/60" : "text-white/75";
  return (
    <div
      style={{ ...cardStyle(wallet), height: CARD_H }}
      className={`relative flex flex-col justify-end overflow-hidden rounded-[16px] p-4 shadow-[0_-1px_0_rgb(255_255_255/0.25)_inset,0_10px_30px_-12px_rgb(0_0_0/0.5)] ${ink} ${className}`}
    >
      <div
        aria-hidden
        className="absolute inset-x-0 top-6 h-11 bg-[linear-gradient(180deg,#303034_0%,#0a0a0b_48%,#1c1c1f_100%)] shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_3px_rgb(0_0_0/0.45)]"
      />
      <div className="absolute inset-x-4 top-[84px] flex h-9 items-center rounded-[6px] bg-[repeating-linear-gradient(135deg,#fff_0_6px,#ececec_6px_12px)] px-3 shadow-[inset_0_1px_2px_rgb(0_0_0/0.18)]">
        <p className="truncate text-[15px] text-black/70 italic">{card.holder}</p>
      </div>
      <p className="text-[17px] tracking-[0.14em] tabular-nums">{card.number}</p>
      <p className={`mt-0.5 text-[12px] font-medium tracking-[0.04em] uppercase ${muted}`}>
        <T k="Berlaku s/d" /> {card.expiry}
      </p>
    </div>
  );
}

/** Apple Wallet–style card face: header strip (icon, name, balance) stays readable when stacked. */
/** `card` = number/expiry/holder line for bank & credit cards (masked unless revealed by the caller). */
export function WalletFace({ wallet, actions, card, className = "" }: { wallet: Face; actions?: ReactNode; card?: { number: string; expiry?: string; holder?: string }; className?: string }) {
  const ink = cardInk(wallet);
  const muted = ink === "text-black" ? "text-black/60" : "text-white/75";
  const logo = resolveBankLogo(wallet.logo, wallet.name);
  // Credit card / Pay Later: the card shows its limit, with what is used and what is left under the name.
  const loan = isLoan(wallet.type);
  const limit = wallet.credit_limit ?? null;
  const usage = loanUsage(wallet.balance, limit);
  return (
    <div
      style={{ ...cardStyle(wallet), height: CARD_H }}
      className={`relative flex flex-col justify-between overflow-hidden rounded-[16px] p-4 shadow-[0_-1px_0_rgb(255_255_255/0.25)_inset,0_10px_30px_-12px_rgb(0_0_0/0.5)] ${ink} ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {logo ? (
            <BankLogo logo={logo.key} />
          ) : (
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/90 text-black/75">
              <Icon name={WALLET_ICON[wallet.type]} className="text-[18px]" filled />
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-[19px] font-semibold tracking-[-0.01em]">{wallet.name}</p>
            {loan && (
              <p className={`truncate text-[12px] font-medium tabular-nums ${muted}`}>
                <T k="Terpakai" /> <Money value={usage.used} sensitive />
                {usage.available !== null && (
                  <>
                    {" · "}
                    <T k="Tersedia" /> <Money value={usage.available} sensitive />
                  </>
                )}
              </p>
            )}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className={`text-[10px] font-semibold tracking-[0.06em] uppercase ${muted}`}>
            <T k={loan ? "Limit" : "Saldo"} />
          </p>
          {loan && limit === null ? (
            <p className={`text-[13px] font-medium ${muted}`}><T k="Belum diisi" /></p>
          ) : (
            <Money value={loan ? (limit ?? 0) : wallet.balance} sensitive className="text-[17px] font-semibold" />
          )}
        </div>
      </div>
      <div className="flex items-end justify-between">
        {card ? (
          <div className="min-w-0">
            <p className="text-[17px] tracking-[0.14em] tabular-nums">{card.number}</p>
            <p className={`mt-0.5 truncate text-[12px] font-medium tracking-[0.04em] uppercase ${muted}`}>
              {[card.holder, card.expiry && `${card.expiry}`].filter(Boolean).join(" · ")}
            </p>
          </div>
        ) : (
          <div>
            <p className={`text-[10px] font-semibold tracking-[0.06em] uppercase ${muted}`}><T k="Jenis" /></p>
            <p className="text-[17px]"><T k={WALLET_TYPE_LABEL[wallet.type]} /></p>
          </div>
        )}
        {actions}
      </div>
    </div>
  );
}

