"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { useT } from "@/components/I18n";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { GOAL_ICON_QUERY, type UnsplashPhoto } from "@/lib/unsplash";

/** Reusable Unsplash cover photo search & picker used by both GoalForm and inline editing in GoalCard. */
export function CoverPicker({
  querySeed,
  icon,
  coverUrl,
  onChange,
  showPreview = false,
}: {
  querySeed: string;
  icon: string;
  coverUrl: string;
  onChange: (url: string) => void;
  showPreview?: boolean;
}) {
  const t = useT();
  const [photoQuery, setPhotoQuery] = useState("");
  const [photos, setPhotos] = useState<UnsplashPhoto[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);

  const searchPhotos = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? (photoQuery.trim() || querySeed.trim() || GOAL_ICON_QUERY[icon] || "landscape")).slice(0, 80);
    setSearching(true);
    try {
      const res = await fetch(`/api/unsplash?q=${encodeURIComponent(q)}&per_page=8`);
      const data = res.ok ? ((await res.json()) as { photos?: UnsplashPhoto[] }) : { photos: [] };
      const list = data.photos ?? [];
      if (list.length > 0 || overrideQuery === GOAL_ICON_QUERY[icon]) {
        setPhotos(list);
      } else {
        const fallback = GOAL_ICON_QUERY[icon] ?? "minimalist landscape";
        const res2 = await fetch(`/api/unsplash?q=${encodeURIComponent(fallback)}&per_page=8`);
        const data2 = res2.ok ? ((await res2.json()) as { photos?: UnsplashPhoto[] }) : { photos: [] };
        setPhotos(data2.photos ?? []);
      }
    } catch {
      setPhotos([]);
    } finally {
      setSearching(false);
      setSearched(true);
    }
  };

  useEffect(() => {
    void searchPhotos(querySeed.trim() || GOAL_ICON_QUERY[icon] || "minimalist landscape");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-2.5">
      {showPreview && coverUrl && (
        <div className="relative h-28 overflow-hidden rounded-[22px] bg-surface-dim">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={coverUrl} alt={querySeed || "Sampul goal"} className="size-full object-cover" />
          <button
            type="button"
            aria-label={t("Hapus foto sampul")}
            onClick={() => onChange("")}
            className="absolute top-2.5 right-2.5 flex size-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md hover:bg-black/75"
          >
            <Icon name="close" className="text-[16px]" />
          </button>
        </div>
      )}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Input
            value={photoQuery}
            onChange={(e) => setPhotoQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void searchPhotos();
              }
            }}
            placeholder={querySeed.trim() ? t("Cari foto {q} di Unsplash…", { q: querySeed.trim() }) : t("Cari foto di Unsplash (mis. Jepang, Rumah)…")}
            className="rounded-full!"
          />
        </div>
        <Button type="button" variant="tonal" size="md" disabled={searching} onClick={() => void searchPhotos()}>
          <Icon name="search" className="text-[18px]" />
          {searching ? t("Mencari…") : t("Cari")}
        </Button>
      </div>
      {photos.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {photos.map((p) => {
            const picked = coverUrl === p.url;
            return (
              <motion.button
                key={p.id}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => onChange(p.url)}
                aria-label={p.alt}
                aria-pressed={picked}
                className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-[16px] bg-surface-dim outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  picked ? "ring-2 ring-primary ring-offset-2 ring-offset-card" : ""
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.thumb} alt={p.alt} loading="lazy" className="size-full object-cover" />
                {picked && (
                  <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-on-primary">
                    <Icon name="check" className="text-[13px]" />
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      )}
      {!showPreview && coverUrl && (
        <div className="flex justify-end">
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
            <Icon name="close" className="text-[15px]" /> {t("Hapus foto sampul")}
          </Button>
        </div>
      )}
      {searched && !searching && photos.length === 0 && (
        <p className="px-1 text-[12px] text-on-surface-variant">{t("Foto tidak ditemukan. Coba kata kunci lain dalam bahasa Inggris.")}</p>
      )}
    </div>
  );
}
