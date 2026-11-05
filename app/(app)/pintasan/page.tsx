import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { CopyButton, CreateToken, RevokeButton } from "@/components/pintasan/TokenControls";
import { Card, EmptyState, Label } from "@/components/ui/EmptyState";
import { getLang, getT } from "@/lib/i18n-server";
import { localeOf } from "@/lib/i18n";
import { PARSERS } from "@/lib/bank-email";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pintasan iPhone · TaMoney" };

export default async function PintasanPage() {
  const { supabase } = await requireUser();
  const [{ data: tokens }, lang, t] = await Promise.all([
    supabase.from("api_tokens").select("id,name,created_at,last_used_at").order("created_at", { ascending: false }),
    getLang(),
    getT(),
  ]);
  const when = (iso: string | null) =>
    iso
      ? new Intl.DateTimeFormat(localeOf(lang), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(iso))
      : t("belum pernah");
  const h = await headers();
  const endpoint = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}/api/pintasan`;
  const emailEndpoint = `${endpoint}/email`;
  const domains = PARSERS.flatMap((p) => p.domains);
  const scanUrl = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}/#struk=`;
  const h2 = "mb-2 px-1 text-[20px] font-bold tracking-[-0.01em]";

  return (
    <div className="max-w-3xl space-y-8">
      <div className="px-1">
        <h1 className="large-title">{t("Pintasan iPhone")}</h1>
        <p className="text-[15px] text-on-surface-variant">{t("Catat transaksi dari Shortcut iPhone (mis. lewat Back Tap) langsung ke TaMoney.")}</p>
      </div>

      <section>
        <h2 className={h2}>{t("Token")}</h2>
        <Card className="space-y-4">
          <CreateToken />
          {!tokens?.length ? (
            <EmptyState icon="key" title={t("Belum ada token")}>
              <p className="max-w-xs text-[15px]">{t("Buat token di atas, lalu pakai di Pintasan iPhone untuk mencatat otomatis.")}</p>
            </EmptyState>
          ) : (
            <ul>
              {tokens.map((tk) => (
                <li key={tk.id} className="flex items-center gap-3 border-b border-outline py-2.5 last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[17px]">{tk.name}</p>
                    <p className="text-[13px] text-on-surface-variant">{t("Terakhir dipakai: {when}", { when: when(tk.last_used_at) })}</p>
                  </div>
                  <RevokeButton id={tk.id} name={tk.name} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <section>
        <h2 className={h2}>{t("Atur Shortcut")}</h2>
        <Card className="space-y-4 text-[15px]">
          <div className="space-y-1.5">
            <Label>Endpoint</Label>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-[8px] bg-surface-dim px-2.5 py-2 text-[13px]">{endpoint}</code>
              <CopyButton text={endpoint} label={t("Salin")} />
            </div>
          </div>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>
              {t("Di aksi")} <b>Get Contents of URL</b>, {t("isi URL dengan endpoint di atas.")}
            </li>
            <li>
              {t("Method")} <b>POST</b>. Headers: <code>Authorization</code> = <code>Bearer &lt;token&gt;</code>.
            </li>
            <li>
              {t("Request Body")} <b>JSON</b> {t("dengan 5 field teks:")} <code>tipe</code> (Expense/Income), <code>kategori</code>, <code>jumlah</code>,{" "}
              <code>sumber</code> ({t("nama dompet")}), <code>text</code> ({t("catatan")}).
            </li>
            <li>
              {t("Tampilkan")} <b>Contents of URL</b> {t("di notifikasi — isinya konfirmasi (mis.")} <i>✓ Pengeluaran Rp 25.000 · Makan &amp; Minum · BRI</i>){" "}
              {t("atau pesan error.")}
            </li>
          </ol>
          <p className="text-[13px] text-on-surface-variant">
            {t(
              "Kategori bahasa Inggris dari AI (Food, Transportation, Bills, …) otomatis dipetakan; yang tidak dikenal masuk kategori Lainnya. Sumber harus cocok dengan nama dompet aktif (Credit Card → Kartu Kredit, Cash → Tunai).",
            )}
          </p>
        </Card>
      </section>

      <section>
        <h2 className={h2}>{t("Catat otomatis dari email bank")}</h2>
        <Card className="space-y-4 text-[15px]">
          <p className="text-on-surface-variant">
            {t("iPhone tidak mengizinkan membaca notifikasi app lain, jadi TaMoney membaca email transaksi dari bank lewat Shortcuts Automation.")}
          </p>
          <div className="space-y-1.5">
            <Label>Endpoint</Label>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-[8px] bg-surface-dim px-2.5 py-2 text-[13px]">{emailEndpoint}</code>
              <CopyButton text={emailEndpoint} label={t("Salin")} />
            </div>
          </div>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>
              {t("Shortcuts → Automation → Buat baru →")} <b>Email</b>, {t("isi kolom Sender dengan alamat email bank, pilih")} <b>Run Immediately</b>.
            </li>
            <li>
              {t("Tambah aksi")} <b>Get Contents of URL</b>: {t("URL endpoint di atas, Method")} <b>POST</b>, Headers <code>Authorization</code> = <code>Bearer &lt;token&gt;</code>.
            </li>
            <li>
              {t("Request Body")} <b>JSON</b>: <code>pengirim</code> ({t("Sender")}), <code>subjek</code> ({t("Subject")}), <code>isi</code> ({t("isi email")}).
            </li>
            <li>
              {t("Tampilkan")} <b>Contents of URL</b> {t("di notifikasi untuk melihat hasilnya.")}
            </li>
          </ol>
          <p className="text-[13px] text-on-surface-variant">
            {domains.length ? t("Pengirim yang didukung: {list}.", { list: domains.join(", ") }) : t("Belum ada bank yang didukung.")}
          </p>
          <Link href="/pintasan/inbox" className="inline-block text-[15px] font-semibold text-primary">
            {t("Buka Perlu ditinjau")}
          </Link>
        </Card>
      </section>

      <section>
        <h2 className={h2}>{t("Scan struk dari Share Sheet")}</h2>
        <Card className="space-y-4 text-[15px]">
          <p className="text-on-surface-variant">
            {t(
              "Screenshot struk atau bukti transfer, tekan Bagikan, pilih Shortcut ini. TaMoney terbuka dan langsung mendeteksi transaksinya; tinggal periksa lalu Simpan.",
            )}
          </p>
          <div className="space-y-1.5">
            <Label>{t("URL untuk Shortcut")}</Label>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-[8px] bg-surface-dim px-2.5 py-2 text-[13px]">{scanUrl}</code>
              <CopyButton text={scanUrl} label={t("Salin")} />
            </div>
          </div>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>
              {t("Buat Shortcut baru, nyalakan")} <b>Show in Share Sheet</b> {t("dengan tipe")} <b>Images</b>.
            </li>
            <li>
              {t("Tambah aksi")} <b>Extract Text from Image</b> ({t("isinya: Shortcut Input")}).
            </li>
            <li>
              {t("Tambah aksi")} <b>URL Encode</b> ({t("isinya: Text dari langkah sebelumnya")}).
            </li>
            <li>
              {t("Tambah aksi")} <b>Open URLs</b>: {t("tempel URL di atas, lalu sisipkan")} <b>URL Encoded Text</b> {t("tepat di belakangnya.")}
            </li>
            <li>{t("Beri nama, mis. Catat ke TaMoney.")}</li>
          </ol>
        </Card>
      </section>
    </div>
  );
}
