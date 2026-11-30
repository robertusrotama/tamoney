"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/components/I18n";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { readReceiptText } from "@/lib/actions/receipt";
import type { ReceiptDraft } from "@/lib/receipt-text";
import type { Category, Wallet } from "@/lib/types";
import { LoadingLines } from "@/components/LoadingScreen";
import { TxForm } from "./TxForm";
import { SavedScreen, type CatatPhase } from "./SavedScreen";
import type { Saved } from "./QuickPicks";

/** form = Isi manual; photo = Pakai foto, with the picked `file` or the Shortcut's Live Text `text` (both run at once). */
export type CatatStart = { step: "photo" | "form"; text?: string; file?: File };
type Step = "photo" | "form";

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
 * with Live Text's text already read, so detection runs at once. A save ends in the full-screen result (SavedScreen).
 */
export function CatatFlow({
  wallets,
  categories,
  budgetPeriod,
  onDone,
  start = { step: "form" },
  external,
  onReady,
  onPhase,
}: {
  wallets: Wallet[];
  categories: Category[];
  budgetPeriod?: { id: string; label: string };
  /** "Tutup" on the result (a dialog closes itself; the inline panel just starts over). */
  onDone?: () => void;
  start?: CatatStart;
  /** Saved by a button outside (the card's Simpan, `form="catat-form"`): the form shows none of its own. */
  external?: boolean;
  /** Tells that outside button whether there is a form to save yet. */
  onReady?: (ready: boolean) => void;
  /** Reports receipt print lifecycle ("idle" | "printing" | "done") to the surrounding host (QuickAdd). */
  onPhase?: (phase: CatatPhase) => void;
}) {
  const t = useT();
  const reduce = useReducedMotion();
  const [step, setStep] = useState<Step>(start.step);
  const [draft, setDraft] = useState<ReceiptDraft | null>(null);
  const [busy, setBusy] = useState<string | null>(start.text ? t("Mendeteksi transaksi…") : start.file ? t("Membaca foto…") : null);
  const [error, setError] = useState<string>();
  const [round, setRound] = useState(0); // "Tambah lagi" starts a fresh form
  const [receipt, setReceipt] = useState<{ saved: Saved; phase: "printing" | "done" } | null>(null);
  const [stageReady, setStageReady] = useState(false);
  const [stageHost, setStageHost] = useState<Element | null>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const hasReceipt = Boolean(receipt);
  const phase: CatatPhase = receipt?.phase ?? "idle";
  useEffect(() => {
    onReady?.(step === "form" && !busy);
  }, [step, busy, onReady]);
  useEffect(() => {
    onPhase?.(phase);
  }, [phase, onPhase]);
  // Let the form fade out cleanly before mounting the receipt print stage.
  useEffect(() => {
    if (!hasReceipt) return;
    const id = setTimeout(() => setStageReady(true), reduce ? 0 : 180);
    return () => clearTimeout(id);
  }, [hasReceipt, reduce]);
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

  // The receipt prints inside the nearest [data-catat-stage] host (desktop left panel or dialog), never full-screen on PC.
  const saving = useCallback((s: Saved | null) => {
    if (!s) {
      setStageReady(false);
      return setReceipt(null);
    }
    setStageHost(anchor.current?.closest("[data-catat-stage]") ?? document.body);
    setReceipt({ saved: s, phase: "printing" });
  }, []);
  const saved = useCallback((s?: Saved) => {
    setStageHost((prev) => prev ?? anchor.current?.closest("[data-catat-stage]") ?? document.body);
    setReceipt((prev) => {
      const data = s ?? prev?.saved;
      return data ? { saved: data, phase: "done" } : null;
    });
  }, []);
  const again = () => {
    setDraft(null);
    setRound((r) => r + 1);
    setStep("form");
    setStageReady(false);
    setReceipt(null);
  };
  const fade = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 0.2 } };

  return (
    <>
      <span ref={anchor} hidden />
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
        <motion.div
          key="form"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: receipt ? 0 : 1, y: receipt ? -4 : 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          inert={!!receipt}
          className="space-y-3"
        >
          <TxForm
            key={round}
            wallets={wallets}
            categories={categories}
            budgetPeriod={budgetPeriod}
            onDone={saved}
            onSaving={saving}
            hideSave={!!receipt}
            prefill={draft ?? undefined}
            external={external}
          />
        </motion.div>
      )}

      </AnimatePresence>
      {stageHost &&
        createPortal(
          <AnimatePresence onExitComplete={() => !receipt && setStageHost(null)}>
            {receipt && stageReady && (
              <SavedScreen
                key="receipt"
                result={receipt.saved}
                phase={receipt.phase}
                inline={external}
                onMore={again}
                onClose={() => {
                  again();
                  onDone?.();
                }}
              />
            )}
          </AnimatePresence>,
          stageHost,
        )}
    </>
  );
}
