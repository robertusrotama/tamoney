"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { useT } from "@/components/I18n";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { resolveBankLogo } from "@/lib/bank-logo-match";
import { BANK_LOGOS, BANK_LOGO_GROUPS, type BankLogoGroup } from "@/lib/bank-logos";
import { BankLogo } from "./BankLogo";

/** Pick a bank / e-money logo for the wallet card: collapsed to the current choice, expands to a searchable grid. */
export function LogoPicker({ value, name, onChange }: { value: string; name: string; onChange: (key: string) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const current = resolveBankLogo(value || null, name);
  const label = current?.name ?? (value === "none" ? t("Tanpa logo") : t("Ikon bawaan"));

  return (
    <fieldset className="space-y-2">
      <legend className="px-1 text-[13px] text-on-surface-variant">{t("Logo bank")}</legend>
      <div className="flex items-center gap-3">
        {current ? <BankLogo logo={current.key} className="size-10" /> : <span className="flex size-10 shrink-0 items-center justify-center rounded-[8px] bg-surface-dim/60 text-[12px] text-on-surface-variant">—</span>}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px]">{label}</span>
          {!value && <span className="block text-[12px] text-on-surface-variant">{t("Otomatis dari nama dompet")}</span>}
        </span>
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
            {t("Otomatis")}
          </Button>
        )}
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? t("Tutup") : t("Pilih")}
        </Button>
      </div>
      {open && (
        <div className="space-y-3 rounded-[16px] bg-surface-dim/50 p-3">
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Cari bank, e-money, atau aplikasi")} aria-label={t("Cari logo")} />
          <div className="max-h-64 space-y-3 overflow-y-auto overscroll-contain">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onChange("none");
                setOpen(false);
              }}
            >
              {t("Tanpa logo")}
            </Button>
            {(Object.keys(BANK_LOGO_GROUPS) as BankLogoGroup[]).map((g) => {
              const items = BANK_LOGOS.filter((l) => l.group === g && (!q || l.name.toLowerCase().includes(q)));
              if (!items.length) return null;
              return (
                <div key={g} className="space-y-1.5">
                  <p className="px-1 text-[12px] font-medium text-on-surface-variant">{BANK_LOGO_GROUPS[g]}</p>
                  <div role="radiogroup" aria-label={BANK_LOGO_GROUPS[g]} className="grid grid-cols-4 gap-2">
                    {items.map((l) => (
                      <motion.button
                        key={l.key}
                        type="button"
                        role="radio"
                        aria-checked={value === l.key}
                        aria-label={l.name}
                        title={l.name}
                        onClick={() => {
                          onChange(l.key);
                          setOpen(false);
                        }}
                        whileTap={{ scale: 0.94 }}
                        className={`rounded-[10px] ring-offset-2 ring-offset-card ${value === l.key ? "ring-2 ring-primary" : ""}`}
                      >
                        <BankLogo logo={l.key} className="aspect-square w-full" />
                      </motion.button>
                    ))}
                  </div>
                </div>
              );
            })}
            {q && !BANK_LOGOS.some((l) => l.name.toLowerCase().includes(q)) && (
              <p className="px-1 text-[13px] text-on-surface-variant">{t("Logo tidak ketemu, kartu memakai ikon bawaan")}</p>
            )}
          </div>
        </div>
      )}
    </fieldset>
  );
}
