"use client";

import { motion } from "motion/react";
import { useState, useTransition } from "react";
import { useT } from "@/components/I18n";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { readReceiptText } from "@/lib/actions/receipt";
import type { ReceiptDraft } from "@/lib/receipt-text";

/**
 * Catat → fill the form from a receipt's text. The iPhone Shortcut runs Live Text ("Extract Text from Image")
 * on the shared screenshot and copies the text; "Tempel" reads it. If the clipboard can't be read, the text can
 * be pasted into a box instead. `highlight` = opened from the Shortcut.
 */
export function ScanReceipt({ onRead, highlight }: { onRead: (r: ReceiptDraft) => void; highlight?: boolean }) {
  const t = useT();
  const [error, setError] = useState<string>();
  const [manual, setManual] = useState(false);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();

  const send = (value: string) =>
    start(async () => {
      setError(undefined);
      const res = await readReceiptText(value);
      if (res.draft) {
        onRead(res.draft);
        setManual(false);
        setText("");
      } else setError(res.error);
    });

  const paste = async () => {
    try {
      send(await navigator.clipboard.readText());
    } catch {
      setManual(true); // clipboard blocked: paste by hand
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
          <span className="mr-auto text-[14px] font-medium">{highlight ? t("Tempel struk yang tadi dibagikan") : t("Isi dari teks struk")}</span>
          <Button type="button" size="sm" variant={highlight ? "primary" : "tonal"} onClick={paste}>
            {t("Tempel")}
          </Button>
          {!manual && (
            <Button type="button" size="sm" variant="ghost" onClick={() => setManual(true)}>
              {t("Manual")}
            </Button>
          )}
        </div>
      )}
      {manual && !pending && (
        <div className="space-y-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder={t("Tempel teks struk di sini")}
            className="w-full rounded-[12px] bg-card p-3 text-[16px] outline-none"
          />
          <Button type="button" size="sm" className="w-full" disabled={!text.trim()} onClick={() => send(text)}>
            {t("Baca")}
          </Button>
        </div>
      )}
      <FormError message={error} />
    </div>
  );
}
