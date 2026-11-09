/** Lampiran transaksi (struk, bukti transfer): limits shared by the form and the server action. */
export const ATTACH_MAX = 4;
export const ATTACH_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
/** Per file, after the form shrank any photo. */
export const ATTACH_MAX_FILE = 2 * 1024 * 1024;
/** All new files of one save: the request body stays under the 4 MB server-action limit. */
export const ATTACH_MAX_TOTAL = 3.5 * 1024 * 1024;

export const ATTACH_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

/** Why these files can't be added (Indonesian message key), or null. `kept` = lampiran already on the transaction. */
export function attachmentError(files: { type: string; size: number }[], kept = 0): string | null {
  if (kept + files.length > ATTACH_MAX) return "Maksimal 4 lampiran";
  if (files.some((f) => !ATTACH_TYPES.includes(f.type))) return "Lampiran harus foto atau PDF";
  if (files.some((f) => f.size > ATTACH_MAX_FILE)) return "Lampiran maksimal 2 MB per file";
  if (files.reduce((n, f) => n + f.size, 0) > ATTACH_MAX_TOTAL) return "Total lampiran maksimal 3,5 MB";
  return null;
}
