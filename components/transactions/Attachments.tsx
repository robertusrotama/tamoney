"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/I18n";
import { Icon } from "@/components/ui/Icon";
import { attachmentUrl } from "@/lib/actions/transactions";
import { ATTACH_MAX, attachmentError } from "@/lib/attachments";

type Item = { file: File; url?: string };

/** Photos are shrunk to 1600px JPEG before they go up (a phone photo is 3–8 MB; a receipt needs far less). */
async function shrink(f: File): Promise<File> {
  if (!f.type.startsWith("image/")) return f;
  const bmp = await createImageBitmap(f);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.8));
  if (!blob) throw new Error("encode");
  return new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

const size = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/**
 * "Lampiran (opsional)": receipts or proof, up to 4 photos/PDFs. New files post as `files` (a hidden file input kept in sync
 * with the list), lampiran the transaction already has post as `keep` (those still listed are kept, the rest are removed).
 */
export function Attachments({ existing = [] }: { existing?: string[] }) {
  const t = useT();
  const [kept, setKept] = useState(existing);
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  const post = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);

  // What the form posts: the hidden input carries the current files.
  useEffect(() => {
    const dt = new DataTransfer();
    items.forEach((i) => dt.items.add(i.file));
    if (post.current) post.current.files = dt.files;
  }, [items]);
  useEffect(() => () => urls.current.forEach(URL.revokeObjectURL), []);

  const add = async (list: FileList | null) => {
    if (!list?.length) return;
    setError(undefined);
    setBusy(true);
    try {
      const files = await Promise.all([...list].map(shrink));
      const err = attachmentError([...items.map((i) => i.file), ...files], kept.length);
      if (err) return setError(t(err));
      setItems((cur) => [
        ...cur,
        ...files.map((file) => {
          const url = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
          if (url) urls.current.push(url);
          return { file, url };
        }),
      ]);
    } catch {
      setError(t("Gagal membaca file, coba lagi"));
    } finally {
      setBusy(false);
    }
  };

  const open = async (path: string) => {
    // Opened first, pointed later: browsers only allow a new tab straight from the tap.
    const w = window.open("about:blank", "_blank");
    const res = await attachmentUrl(path);
    if (!res.url) {
      w?.close();
      return setError(t(res.error ?? "Lampiran tidak ditemukan"));
    }
    if (w) w.location.href = res.url;
    else window.open(res.url, "_blank"); // the pre-opened tab was blocked: try once more
  };

  const full = kept.length + items.length >= ATTACH_MAX;
  const row = "flex items-center gap-3 rounded-[14px] bg-inset p-2.5";
  const thumb = "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-card";
  const remove = "flex size-8 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-dim focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none";
  const fade = { initial: { opacity: 0, scale: 0.96 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.96 }, transition: { type: "spring" as const, bounce: 0, duration: 0.25 } };

  return (
    <div className="space-y-2">
      <p className="flex items-baseline justify-between px-1 text-[13px] font-medium text-on-surface-variant">
        {t("Lampiran")}
        <span className="font-normal">{t("Opsional")}</span>
      </p>
      {kept.map((p) => (
        <input key={p} type="hidden" name="keep" value={p} />
      ))}
      <input ref={post} type="file" name="files" multiple hidden tabIndex={-1} aria-hidden />

      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {kept.map((p, i) => (
            <motion.li key={p} layout {...fade} className={row}>
              <button type="button" onClick={() => void open(p)} className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none">
                <span className={thumb}>
                  <Icon name={p.endsWith(".pdf") ? "description" : "image"} className="text-[18px]" />
                </span>
                <span className="min-w-0 flex-1 truncate text-[15px]">{t("Lampiran {n}", { n: i + 1 })}</span>
              </button>
              <button type="button" aria-label={t("Hapus lampiran")} onClick={() => setKept((k) => k.filter((x) => x !== p))} className={remove}>
                <Icon name="close" className="text-[18px]" />
              </button>
            </motion.li>
          ))}
          {items.map((i) => (
            <motion.li key={i.url ?? i.file.name + i.file.size + i.file.lastModified} layout {...fade} className={row}>
              <span className={thumb}>
                {i.url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a local blob preview
                  <img src={i.url} alt="" className="size-full object-cover" />
                ) : (
                  <Icon name="description" className="text-[18px]" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px]">{i.file.name}</span>
                <span className="block text-[13px] text-on-surface-variant">{size(i.file.size)}</span>
              </span>
              <button type="button" aria-label={t("Hapus lampiran")} onClick={() => setItems((cur) => cur.filter((x) => x !== i))} className={remove}>
                <Icon name="close" className="text-[18px]" />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {!full && (
        <button
          type="button"
          disabled={busy}
          onClick={() => pick.current?.click()}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] border border-dashed border-on-surface-variant/40 text-[15px] font-medium text-on-surface-variant hover:bg-surface-dim/60 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-50"
        >
          <Icon name={busy ? "progress_activity" : "attach_file"} className="text-[18px]" />
          {busy ? t("Memproses…") : t("Tambah foto atau PDF")}
        </button>
      )}
      <input
        ref={pick}
        type="file"
        accept="image/*,application/pdf"
        multiple
        hidden
        onChange={(e) => {
          const list = e.target.files;
          void add(list).then(() => {
            e.target.value = "";
          });
        }}
      />
      {error && (
        <p role="alert" className="px-1 text-[13px] text-negative">
          {error}
        </p>
      )}
    </div>
  );
}
