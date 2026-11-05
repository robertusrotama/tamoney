import { bankLogo, bankLogoSrc } from "@/lib/bank-logos";

/** A bank / e-money logo on a white tile; renders nothing for an unknown or empty key. */
export function BankLogo({ logo, className = "size-8" }: { logo: string | null | undefined; className?: string }) {
  const l = bankLogo(logo);
  if (!l) return null;
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-white p-[3px] ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static SVG from public/logos */}
      <img src={bankLogoSrc(l.key)} alt={l.name} loading="lazy" draggable={false} className="size-full object-contain" />
    </span>
  );
}
