"use server";

import { getCategories, getWallets } from "@/lib/queries";
import { readReceipt, type ReceiptRead } from "@/lib/receipt";
import { todayWib } from "@/lib/reports";
import { requireUser } from "@/lib/supabase/server";

const MAX_BYTES = 4 * 1024 * 1024; // the client shrinks photos first; this only stops oversized uploads

/** Catat → Scan struk: reads the uploaded image into a draft. Nothing is saved; the image is not kept. */
export async function scanReceipt(fd: FormData): Promise<{ read?: ReceiptRead; error?: string }> {
  const file = fd.get("image");
  if (!(file instanceof File) || !file.type.startsWith("image/")) return { error: "Pilih gambar struk atau bukti transaksi" };
  if (file.size > MAX_BYTES) return { error: "Gambar terlalu besar" };

  const { supabase } = await requireUser();
  const [categories, wallets] = await Promise.all([getCategories(supabase), getWallets(supabase)]);
  try {
    const read = await readReceipt(new Uint8Array(await file.arrayBuffer()), file.type, { categories, wallets, today: todayWib() });
    if (!read.found || read.amount <= 0) return { error: "Tidak menemukan transaksi di gambar ini" };
    return { read };
  } catch (e) {
    console.error("scanReceipt", e);
    return { error: "Gagal membaca struk, coba lagi" };
  }
}
