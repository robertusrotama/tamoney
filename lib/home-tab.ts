export type HomeTab = "riwayat" | "dashboard";

/** ?tab= on Analitik (/): anything other than "dashboard" opens Riwayat (default). */
export const homeTab = (v: string | null | undefined): HomeTab => (v === "dashboard" ? "dashboard" : "riwayat");
