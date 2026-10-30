"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/I18n";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { readReceiptText } from "@/lib/actions/receipt";
import type { ReceiptDraft } from "@/lib/receipt-text";
import type { Category, Wallet } from "@/lib/types";
import { TxForm } from "./TxForm";

export type CatatStart = { step: "choose" | "photo"; text?: string };
type Step = "choose" | "photo" | "form";

const MAX_SIDE = 2000; // big enough for small print, small enough to OCR quickly on a phone

/** Phone photos are 12+ MP: redraw at most MAX_SIDE px before OCR. */
async function shrink(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas;
}

/** On-device OCR (Tesseract, loaded only when a photo is picked); `onProgress` gets 0–1. */
async function ocr(file: Blob, onProgress: (p: number) => void): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["ind", "eng"], 1, {
    logger: (m) => m.status === "recognizing text" && onProgress(m.progress),
  });
  try {
    return (await worker.recognize(await shrink(file))).data.text;
  } finally {
    void worker.terminate();
  }
}

function Choice({ icon, title, hint, onClick }: { icon: string; title: string; hint: string; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className="flex w-full items-center gap-4 rounded-[18px] bg-surface-dim/70 p-4 text-left hover:bg-surface-dim"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-primary-container text-primary">
        <Icon name={icon} className="text-[24px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold">{title}</span>
        <span className="block text-[13px] text-on-surface-variant">{hint}</span>
      </span>
      <Icon name="chevron_right" className="text-[20px] text-on-surface-variant" />
    </motion.button>
  );
}

/**
 * Catat: choose "Isi manual" (the form) or "Pakai foto" (photo or camera → OCR → rules + learned category).
 * A photo's result opens the same form, filled in, to check and save. The iPhone Shortcut starts at "photo"
 * with Live Text's text already read, so detection runs at once.
 */
export function CatatFlow({
  wallets,
  categories,
  budgetPeriod,
  onDone,
  start = { step: "choose" },
}: {
  wallets: Wallet[];
  categories: Category[];
  budgetPeriod?: { id: string; label: string };
  onDone: () => void;
  start?: CatatStart;
}) {
  const t = useT();
  const [step, setStep] = useState<Step>(start.step);
  const [draft, setDraft] = useState<ReceiptDraft | null>(null);
  const [busy, setBusy] = useState<string | null>(start.text ? t("Mendeteksi transaksi…") : null);
  const [error, setError] = useState<string>();
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  const detect = async (text: string) => {
    setBusy(t("Mendeteksi transaksi…"));
    const res = await readReceiptText(text);
    setBusy(null);
    if (!res.draft) return setError(res.error);
    setDraft(res.draft);
    setStep("form");
  };

  const fromPhoto = async (file: File) => {
    setError(undefined);
    try {
      setBusy(t("Membaca foto…"));
      const text = await ocr(file, (p) => setBusy(t("Membaca foto… {n}%", { n: Math.round(p * 100) })));
      await detect(text);
    } catch {
      setBusy(null);
      setError(t("Gagal membaca foto, coba lagi"));
    }
  };

  // From the Shortcut: the text is here already, detect without a tap.
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current || !start.text) return;
    ran.current = true;
    void detect(start.text);
  }, [start.text]); // eslint-disable-line react-hooks/exhaustive-deps -- once per arrival

  const fade = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 0.2 } };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {step === "choose" && (
        <motion.div key="choose" {...fade} className="space-y-3">
          <Choice icon="edit_note" title={t("Isi manual")} hint={t("Ketik nominal, kategori, dan dompet")} onClick={() => setStep("form")} />
          <Choice icon="photo_camera" title={t("Pakai foto")} hint={t("Struk atau bukti transfer, terdeteksi otomatis")} onClick={() => setStep("photo")} />
        </motion.div>
      )}

      {step === "photo" && (
        <motion.div key="photo" {...fade} className="space-y-4">
          {busy ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.9, ease: "linear" }} className="flex text-primary">
                <Icon name="progress_activity" className="text-[32px]" />
              </motion.span>
              <p className="text-[17px] font-semibold">{busy}</p>
              <p className="text-[13px] text-on-surface-variant">{t("Semua dibaca di perangkat dan akunmu, tanpa AI.")}</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Button type="button" variant="tonal" className="h-24 flex-col gap-1.5" onClick={() => camera.current?.click()}>
                  <Icon name="photo_camera" className="text-[26px]" /> {t("Kamera")}
                </Button>
                <Button type="button" variant="tonal" className="h-24 flex-col gap-1.5" onClick={() => gallery.current?.click()}>
                  <Icon name="image" className="text-[26px]" /> {t("Pilih foto")}
                </Button>
              </div>
              <FormError message={error} />
              <button type="button" onClick={() => setStep("form")} className="w-full text-center text-[15px] text-primary">
                {t("Isi manual saja")}
              </button>
            </>
          )}
          {[gallery, camera].map((ref, i) => (
            <input
              key={i}
              ref={ref}
              type="file"
              accept="image/*"
              capture={i === 1 ? "environment" : undefined}
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void fromPhoto(f);
              }}
            />
          ))}
        </motion.div>
      )}

      {step === "form" && (
        <motion.div key="form" {...fade} className="space-y-3">
          {draft && (
            <p className="flex items-center gap-2 rounded-[12px] bg-positive-container px-3 py-2 text-[14px] font-medium text-positive">
              <Icon name="check_circle" className="text-[16px]" /> {t("Terdeteksi. Periksa lalu Simpan.")}
            </p>
          )}
          <TxForm wallets={wallets} categories={categories} budgetPeriod={budgetPeriod} onDone={onDone} prefill={draft ?? undefined} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
