"use client";

import { motion } from "motion/react";
import { useRef, useState, useTransition } from "react";
import { useT } from "@/components/I18n";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { scanReceipt } from "@/lib/actions/receipt";
import type { ReceiptRead } from "@/lib/receipt";

const MAX_SIDE = 1600; // enough for small print; keeps the upload well under the action body limit

/** Phone photos and screenshots are several MB: redraw at most MAX_SIDE px as JPEG before sending. */
async function shrink(blob: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.85));
}

/**
 * Catat → read a receipt or payment screenshot with AI and prefill the form.
 * "Tempel" reads an image from the clipboard (the iPhone Shortcut copies the shared screenshot there);
 * "Pilih gambar" opens the photo library / camera. `highlight` = opened from the Shortcut.
 */
export function ScanReceipt({ onRead, highlight }: { onRead: (r: ReceiptRead) => void; highlight?: boolean }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const send = (blob: Blob) =>
    start(async () => {
      setError(undefined);
      try {
        const fd = new FormData();
        fd.set("image", await shrink(blob), "struk.jpg");
        const res = await scanReceipt(fd);
        if (res.read) onRead(res.read);
        else setError(res.error);
      } catch {
        setError(t("Gagal membaca struk, coba lagi"));
      }
    });

  const paste = async () => {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((x) => x.startsWith("image/"));
        if (type) return send(await item.getType(type));
      }
      setError(t("Tidak ada gambar di clipboard"));
    } catch {
      setError(t("Tidak bisa membaca clipboard. Pakai Pilih gambar."));
    }
  };

  return (
    <div className={`space-y-2 rounded-[16px] p-3 ${highlight ? "bg-primary-container" : "bg-surface-dim/60"}`}>
      {pending ? (
        <div className="flex h-9 items-center justify-center gap-2 text-[15px] font-medium text-primary">
          <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.9, ease: "linear" }} className="flex">
            <Icon name="progress_activity" className="text-[18px]" />
          </motion.span>
          {t("Membaca struk…")}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Icon name="receipt_long" className="ml-1 text-[18px] text-primary" />
          <span className="mr-auto text-[14px] font-medium">{highlight ? t("Tempel struk yang tadi dibagikan") : t("Scan struk")}</span>
          <Button type="button" size="sm" variant={highlight ? "primary" : "tonal"} onClick={paste}>
            {t("Tempel")}
          </Button>
          <Button type="button" size="sm" variant="tonal" onClick={() => input.current?.click()}>
            {t("Pilih gambar")}
          </Button>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) send(f);
        }}
      />
      <FormError message={error} />
    </div>
  );
}
