"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { CoverPicker } from "@/components/goals/CoverPicker";
import { useT } from "@/components/I18n";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Segmented } from "@/components/ui/Segmented";
import type { BrandLogoItem } from "@/lib/brand-logo";

type VisualTab = "logo" | "cover";

/**
 * Dual visual picker for recurring bills:
 * - "Logo brand": live search of commercial brand SVG logos (Netflix, Spotify, iCloud, ChatGPT, etc.) via /api/brand-logo.
 * - "Foto cover": Unsplash background photo search via CoverPicker.
 */
export function BillVisualPicker({
  querySeed,
  icon,
  logoUrl,
  coverUrl,
  onLogoChange,
  onCoverChange,
}: {
  querySeed: string;
  icon: string;
  logoUrl: string;
  coverUrl: string;
  onLogoChange: (url: string) => void;
  onCoverChange: (url: string) => void;
}) {
  const t = useT();
  const [tab, setTab] = useState<VisualTab>("logo");
  const [query, setQuery] = useState("");
  const [logos, setLogos] = useState<BrandLogoItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);

  const searchLogos = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? (query.trim() || querySeed.trim() || "netflix")).slice(0, 60);
    setSearching(true);
    try {
      const res = await fetch(`/api/brand-logo?q=${encodeURIComponent(q)}`);
      const data = res.ok ? ((await res.json()) as { logos?: BrandLogoItem[] }) : { logos: [] };
      setLogos(data.logos ?? []);
    } catch {
      setLogos([]);
    } finally {
      setSearching(false);
      setSearched(true);
    }
  };

  useEffect(() => {
    void searchLogos(querySeed.trim() || "netflix");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-3">
      <Segmented<VisualTab>
        value={tab}
        onChange={setTab}
        options={[
          { value: "logo", label: t("Logo brand") },
          { value: "cover", label: t("Foto cover") },
        ]}
      />

      {tab === "logo" ? (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void searchLogos();
                  }
                }}
                placeholder={t("Cari logo (mis. Netflix, Spotify)…")}
                className="rounded-full!"
              />
            </div>
            <Button type="button" variant="tonal" size="md" disabled={searching} onClick={() => void searchLogos()}>
              <Icon name="search" className="text-[18px]" />
              {searching ? t("Mencari…") : t("Cari")}
            </Button>
          </div>

          {logos.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {logos.map((item) => {
                const picked = logoUrl === item.url;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => onLogoChange(item.url)}
                    aria-label={item.name}
                    aria-pressed={picked}
                    title={item.name}
                    className={`relative flex size-14 shrink-0 items-center justify-center rounded-[16px] bg-white p-2.5 outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      picked ? "ring-2 ring-primary ring-offset-2 ring-offset-card" : ""
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.url} alt={item.name} loading="lazy" className="size-full object-contain" />
                    {picked && (
                      <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-primary text-on-primary shadow-pop">
                        <Icon name="check" className="text-[12px]" />
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>
          )}

          {logoUrl && (
            <div className="flex justify-end">
              <Button type="button" variant="ghost" size="sm" onClick={() => onLogoChange("")}>
                <Icon name="close" className="text-[15px]" /> {t("Hapus logo")}
              </Button>
            </div>
          )}

          {searched && !searching && logos.length === 0 && (
            <p className="px-1 text-[12px] text-on-surface-variant">{t("Logo tidak ditemukan. Coba nama merek lain.")}</p>
          )}
        </div>
      ) : (
        <CoverPicker querySeed={querySeed} icon={icon} coverUrl={coverUrl} onChange={onCoverChange} />
      )}
    </div>
  );
}
