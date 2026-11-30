"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, useTransition } from "react";
import { useT } from "@/components/I18n";
import { Avatar, AVATARS, type Profile } from "@/components/ui/Avatar";
import { Button, IconButton } from "@/components/ui/Button";
import { Field, FormError, Input, PasswordField } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Picker } from "@/components/ui/Picker";
import { Segmented } from "@/components/ui/Segmented";
import { useFormDone } from "@/components/ui/useFormDone";
import { THEME_COOKIE, type Theme } from "@/components/shell/prefs";
import { CARD_COLORS, WALLET_ICON, type CardColor } from "@/components/wallets/style";
import { changePassword, saveDefaultWallet, saveProfile, saveUsername } from "@/lib/actions/account";
import { signOut } from "@/lib/actions/auth";
import { LANG_COOKIE, type Lang } from "@/lib/i18n";
import type { Wallet } from "@/lib/types";
import { canTransact } from "@/lib/wallet-groups";

/** Forms sit inside a grouped card (page.tsx), so no surface of their own. */
const card = "p-4";

export function ProfileForm({ profile }: { profile: Profile }) {
  const t = useT();
  const { state, pending, onSubmit } = useFormDone(saveProfile);
  const [name, setName] = useState(profile.display_name);
  const [avatar, setAvatar] = useState(profile.avatar ?? "");
  const [color, setColor] = useState<CardColor | "">(profile.avatar_color ?? "");
  const preview: Profile = { display_name: name, avatar: avatar || null, avatar_color: color || null };

  return (
    <form method="post" onSubmit={onSubmit} className={`${card} space-y-4`}>
      <input type="hidden" name="avatar" value={avatar} />
      <input type="hidden" name="avatar_color" value={color} />
      <div className="flex items-center gap-4">
        <motion.div key={`${avatar}${color}`} initial={{ scale: 0.85 }} animate={{ scale: 1 }} transition={{ type: "spring", bounce: 0.4, duration: 0.4 }}>
          <Avatar profile={preview} size={72} />
        </motion.div>
        <div className="flex-1">
          <Field label={t("Nama tampilan")}>
            <Input name="display_name" value={name} onChange={(e) => setName(e.target.value)} maxLength={50} required />
          </Field>
        </div>
      </div>

      <div>
        <p className="mb-2 text-[13px] font-medium text-on-surface-variant">Avatar</p>
        <div role="radiogroup" aria-label="Avatar" className="grid grid-cols-8 gap-1.5 sm:grid-cols-12">
          <button
            type="button"
            role="radio"
            aria-checked={!avatar}
            aria-label={t("Inisial nama")}
            onClick={() => setAvatar("")}
            className={`flex aspect-square items-center justify-center rounded-full text-[14px] font-semibold ${!avatar ? "bg-primary-container text-primary ring-2 ring-primary" : "bg-surface-dim text-on-surface-variant hover:bg-on-surface/10"}`}
          >
            {name.charAt(0).toUpperCase() || "A"}
          </button>
          {AVATARS.map((a) => (
            <motion.button
              key={a}
              type="button"
              role="radio"
              aria-checked={avatar === a}
              aria-label={t("Avatar {a}", { a })}
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                setAvatar(a);
                if (!color) setColor("blue");
              }}
              className={`flex aspect-square items-center justify-center rounded-full text-[20px] ${avatar === a ? "bg-primary-container ring-2 ring-primary" : "bg-surface-dim hover:bg-on-surface/10"}`}
            >
              {a}
            </motion.button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-[13px] font-medium text-on-surface-variant">{t("Warna")}</p>
        <div role="radiogroup" aria-label={t("Warna avatar")} className="flex flex-wrap gap-2">
          {(Object.keys(CARD_COLORS) as CardColor[]).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={color === c}
              aria-label={CARD_COLORS[c][2]}
              onClick={() => setColor(c)}
              style={{ background: `linear-gradient(180deg, ${CARD_COLORS[c][0]}, ${CARD_COLORS[c][1]})` }}
              className={`size-8 rounded-full transition-transform hover:scale-110 active:scale-95 ${color === c ? "ring-2 ring-primary ring-offset-2 ring-offset-card" : ""}`}
            />
          ))}
        </div>
      </div>

      <FormError message={state.error} />
      <div className="flex items-center justify-end gap-3">
        {state.ok && <span className="text-[13px] text-positive">{t("Tersimpan")}</span>}
        <Button type="submit" disabled={pending}>
          {pending ? t("Menyimpan…") : t("Simpan profil")}
        </Button>
      </div>
    </form>
  );
}

/** Add or change the username used to sign in (besides the e-mail). Read-only until the pencil is tapped; lowercased as typed, as it is stored. */
export function UsernameForm({ username }: { username: string | null }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const done = useCallback(() => setEditing(false), []);
  const { state, pending, onSubmit } = useFormDone(saveUsername, done);
  const [value, setValue] = useState(username ?? "");
  const input = useRef<HTMLInputElement>(null);
  const cancel = () => {
    setValue(username ?? "");
    setEditing(false);
  };
  const icon = (name: string) => (
    <motion.span key={name} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", bounce: 0.3, duration: 0.3 }} className="flex">
      <Icon name={name} className="text-[20px]" />
    </motion.span>
  );
  return (
    <form method="post" onSubmit={onSubmit} className={`${card} space-y-3`}>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Field label="Username">
            <Input
              ref={input}
              name="username"
              value={value}
              onChange={(e) => setValue(e.target.value.toLowerCase())}
              onKeyDown={(e) => e.key === "Escape" && cancel()}
              readOnly={!editing}
              placeholder={t("Belum diatur")}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              minLength={3}
              maxLength={20}
              pattern="[a-z0-9_.]+"
              required
            />
          </Field>
        </div>
        <div className="flex h-12 items-center gap-1">
          {editing ? (
            <>
              <IconButton type="submit" tone="primary" aria-label={t("Simpan username")} disabled={pending || value === (username ?? "")}>
                {icon("check")}
              </IconButton>
              <IconButton aria-label={t("Batal")} onClick={cancel} disabled={pending}>
                {icon("close")}
              </IconButton>
            </>
          ) : (
            <IconButton
              aria-label={t("Ubah username")}
              onClick={() => {
                setEditing(true);
                input.current?.focus();
              }}
            >
              {icon("edit")}
            </IconButton>
          )}
        </div>
      </div>
      <AnimatePresence initial={false}>
        {editing && (
          <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden px-1 text-[13px] text-on-surface-variant">
            {t("Huruf, angka, titik, atau garis bawah. Bisa dipakai untuk masuk.")}
          </motion.p>
        )}
      </AnimatePresence>
      {editing && <FormError message={state.error} />}
      <AnimatePresence>
        {state.ok && !editing && (
          <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="px-1 text-[13px] text-positive">
            {t("Tersimpan")}
          </motion.p>
        )}
      </AnimatePresence>
    </form>
  );
}

/** Email (read-only) and password. The password form stays folded until "Ganti password" is tapped. */
export function PasswordForm({ email }: { email: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const done = useCallback(() => setOpen(false), []);
  const { state, pending, onSubmit, version } = useFormDone(changePassword, done);
  return (
    <div>
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="text-[13px] text-on-surface-variant">Email</p>
          <p className="truncate text-[17px]">{email}</p>
        </div>
        <Button type="button" variant="tonal" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? t("Batal") : t("Ganti password")}
        </Button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.form
            method="post"
            onSubmit={onSubmit}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", bounce: 0, duration: 0.35 }}
            className="overflow-hidden"
          >
            <div className="space-y-4 px-4 pb-4">
              <input type="text" value={email} readOnly hidden autoComplete="username" />
              <Field label={t("Password saat ini")}>
                <PasswordField name="current" autoComplete="current-password" required />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("Password baru")} hint={t("Minimal 8 karakter")}>
                  <PasswordField name="password" autoComplete="new-password" required minLength={8} />
                </Field>
                <Field label={t("Ulangi password baru")}>
                  <PasswordField name="confirm" autoComplete="new-password" required minLength={8} />
                </Field>
              </div>
              <FormError message={state.error} />
              <div className="flex justify-end">
                <Button type="submit" disabled={pending}>
                  {pending ? t("Menyimpan…") : t("Simpan password")}
                </Button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
      {!open && version > 0 && !state.error && <p className="px-4 pb-3 text-[13px] text-positive">{t("Password diganti")}</p>}
    </div>
  );
}

/** Applies at once (data-theme on <html>) and remembers it in a cookie the root layout reads. */
export function ThemePicker({ initial }: { initial: Theme }) {
  const t = useT();
  const [theme, setTheme] = useState(initial);
  const router = useRouter();
  const pick = (v: Theme) => {
    setTheme(v);
    if (v === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = v;
    document.cookie = `${THEME_COOKIE}=${v}; path=/; max-age=31536000; samesite=lax`;
    router.refresh(); // server re-renders <html data-theme> from the cookie, so nothing can put the old theme back
  };
  return (
    <Segmented
      pill
      value={theme}
      onChange={pick}
      options={[
        { value: "system", label: t("Sistem") },
        { value: "light", label: t("Terang") },
        { value: "dark", label: t("Gelap") },
      ]}
    />
  );
}

/** Switches UI language. Cookie read by the root layout; names of wallets and categories stay as typed. */
export function LangPicker({ initial }: { initial: Lang }) {
  const [lang, setLang] = useState(initial);
  const router = useRouter();
  const pick = (v: Lang) => {
    setLang(v);
    document.cookie = `${LANG_COOKIE}=${v}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };
  return (
    <Segmented
      pill
      value={lang}
      onChange={pick}
      options={[
        { value: "id", label: "Indonesia" },
        { value: "en", label: "English" },
      ]}
    />
  );
}

/** Source wallet preselected in Catat (expense, income, transfer). Saves on pick. */
export function DefaultWalletPicker({ wallets: allWallets, initial }: { wallets: Wallet[]; initial: string | null }) {
  const t = useT();
  const wallets = allWallets.filter((w) => canTransact(w.type));
  const [value, setValue] = useState(initial && wallets.some((w) => w.id === initial) ? initial : "");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const pick = (id: string) => {
    setValue(id);
    start(async () => setError((await saveDefaultWallet(id)).error));
  };
  return (
    <div className="space-y-1">
      <Picker
        label={t("Dompet default")}
        placeholder={t("Dompet pertama")}
        value={value}
        onChange={pick}
        options={wallets.map((w) => ({ value: w.id, label: w.name, icon: WALLET_ICON[w.type] }))}
      />
      {pending ? null : <FormError message={error} />}
    </div>
  );
}

export function SignOutButton() {
  const t = useT();
  return (
    <form action={signOut}>
      <Button type="submit" variant="danger" className="w-full">
        {t("Keluar")}
      </Button>
    </form>
  );
}
