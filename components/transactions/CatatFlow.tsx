"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/components/I18n";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { readReceiptText } from "@/lib/actions/receipt";
import type { ReceiptDraft } from "@/lib/receipt-text";
import type { Category, Wallet } from "@/lib/types";
import { LoadingLines } from "@/components/LoadingScreen";
import { TxForm } from "./TxForm";
import { Money } from "@/components/ui/Money";
import type { Saved } from "./QuickPicks";

/** form = Isi manual; photo = Pakai foto, with the picked `file` or the Shortcut's Live Text `text` (both run at once). */
export type CatatStart = { step: "photo" | "form"; text?: string; file?: File };
type Step = "photo" | "form" | "done";

// Same playful loading as the first-load screen, its own lines.
const SCAN_LINES = [
  "Lagi liat foto kamu…",
  "Lagi baca struk kamu…",
  "Nyari angka totalnya…",
  "Ngecek tanggal sama tokonya…",
  "Nebak kategorinya dari kebiasaan kamu…",
  "Dikit lagi, lagi dirapihin…",
];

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

/**
 * Catat: "Isi manual" (the form) or "Pakai foto" (photo or camera → OCR → rules + learned category).
 * A photo's result opens the same form, filled in, to check and save. The iPhone Shortcut starts at "photo"
 * with Live Text's text already read, so detection runs at once.
 */
export function CatatFlow({
  wallets,
  categories,
  budgetPeriod,
  onDone,
  start = { step: "form" },
  onResult,
}: {
  wallets: Wallet[];
  categories: Category[];
  budgetPeriod?: { id: string; label: string };
  onDone: () => void;
  start?: CatatStart;
  /** True while the result screen shows (the dialog drops its header then). */
  onResult?: (on: boolean) => void;
}) {
  const t = useT();
  const [step, setStep] = useState<Step>(start.step);
  const [draft, setDraft] = useState<ReceiptDraft | null>(null);
  const [busy, setBusy] = useState<string | null>(start.text ? t("Mendeteksi transaksi…") : start.file ? t("Membaca foto…") : null);
  const [error, setError] = useState<string>();
  const [round, setRound] = useState(0); // "Tambah lagi" starts a fresh form
  const [result, setResult] = useState<Saved>();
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
    if (ran.current) return;
    ran.current = true;
    if (start.text) void detect(start.text);
    else if (start.file) void fromPhoto(start.file);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once per open

  const saved = useCallback(
    (s?: Saved) => {
      setResult(s);
      setStep("done");
      onResult?.(true);
    },
    [onResult],
  );
  const fade = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 0.2 } };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {step === "photo" && (
        <motion.div key="photo" {...fade} className="space-y-4">
          {busy ? (
            <div role="status" aria-live="polite" className="flex justify-center py-8">
              <LoadingLines title={busy} lines={SCAN_LINES} />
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
          <TxForm key={round} wallets={wallets} categories={categories} budgetPeriod={budgetPeriod} onDone={saved} prefill={draft ?? undefined} />
        </motion.div>
      )}

      {step === "done" && (
        <motion.div key="done" {...fade} className="flex min-h-full flex-col pt-6 md:pt-2">
          <div role="status" aria-live="polite" className="flex flex-1 flex-col items-center text-center">
            <BouncingBall />
            <p className="mt-6 text-[22px] font-bold tracking-[-0.01em]">{t("Transaksi berhasil ditambahkan")}</p>
            {result && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.9, type: "spring", bounce: 0.2, duration: 0.5 }}
                className="mt-6 w-full rounded-[20px] bg-surface-dim px-5 py-5"
              >
                <Money
                  value={result.kind === "expense" ? -result.amount : result.amount}
                  sign={result.kind === "income" ? "auto" : "none"}
                  className={`block text-[34px] font-bold tracking-[-0.02em] ${result.kind === "expense" ? "text-negative" : result.kind === "income" ? "text-positive" : ""}`}
                />
                <p className="mt-2 flex items-center justify-center gap-1.5 text-[15px] text-on-surface-variant">
                  <Icon name={result.icon} className="text-[17px]" /> {result.label}
                </p>
              </motion.div>
            )}
          </div>
          <div className="mt-10 space-y-3">
            <Button
              type="button"
              className="h-14 w-full text-[17px]"
              onClick={() => {
                setDraft(null);
                setRound((r) => r + 1);
                setStep("form");
                onResult?.(false);
              }}
            >
              <Icon name="add" className="text-[20px]" /> {t("Tambah lagi")}
            </Button>
            <Button type="button" variant="tonal" className="h-14 w-full text-[17px]" onClick={onDone}>
              {t("Tutup")}
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** A green ball drops in, bounces twice (squashing on each landing), then settles and a check pops inside. */
function BouncingBall() {
  return (
    <div className="flex h-36 items-end justify-center" aria-hidden>
      <motion.div
        className="flex size-20 items-center justify-center rounded-full bg-positive text-white shadow-[0_14px_30px_-10px_rgb(36_138_61/0.7)]"
        initial={{ y: -110, scaleX: 1, scaleY: 1 }}
        animate={{ y: [-110, 0, -48, 0, -16, 0], scaleX: [1, 1.18, 0.95, 1.1, 0.98, 1], scaleY: [1, 0.82, 1.06, 0.9, 1.02, 1] }}
        transition={{ duration: 1.1, times: [0, 0.3, 0.5, 0.7, 0.85, 1], ease: ["easeIn", "easeOut", "easeIn", "easeOut", "easeIn"] }}
        style={{ originY: 1 }}
      >
        <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 1.05, type: "spring", bounce: 0.5, duration: 0.5 }} className="flex">
          <Icon name="check" className="text-[44px]" />
        </motion.span>
      </motion.div>
    </div>
  );
}
