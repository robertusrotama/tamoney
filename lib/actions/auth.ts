"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authErrorMessage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "./state";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
// Where links in auth emails point. The request's own origin (so a local sign-up links to localhost and
// production to production), then the forwarded host, then Vercel's production domain. Never empty:
// an empty or unlisted redirect makes Supabase fall back to its Site URL.
const origin = async () => {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return h.get("origin") ?? (host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : prod ? `https://${prod}` : "https://tamoney.vercel.app");
};
const MIN_PASSWORD = 8;

export async function signIn(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  // "Email atau username": anything without "@" is a username, resolved to its e-mail (null = unknown, same error as a wrong password).
  const id = str(fd, "identifier");
  const email = id.includes("@") ? id : ((await supabase.rpc("login_email", { p_username: id })).data as string | null) ?? "";
  if (!email) return { error: authErrorMessage("Invalid login credentials") };
  const { error } = await supabase.auth.signInWithPassword({ email, password: str(fd, "password") });
  if (error) return { error: authErrorMessage(error.message) };
  redirect("/");
}

export async function signUp(_: ActionState, fd: FormData): Promise<ActionState> {
  const password = str(fd, "password");
  if (password.length < MIN_PASSWORD) return { error: `Password minimal ${MIN_PASSWORD} karakter` };
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: str(fd, "email"),
    password,
    options: {
      data: { display_name: str(fd, "name") },
      emailRedirectTo: `${await origin()}/auth/callback`,
    },
  });
  if (error) return { error: authErrorMessage(error.message) };
  return { ok: true };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/masuk");
}

export async function requestPasswordReset(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(str(fd, "email"), {
    redirectTo: `${await origin()}/auth/callback?next=/reset-password`,
  });
  if (error) return { error: authErrorMessage(error.message) };
  return { ok: true };
}

export async function updatePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const password = str(fd, "password");
  if (password.length < MIN_PASSWORD) return { error: `Password minimal ${MIN_PASSWORD} karakter` };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: authErrorMessage(error.message) };
  redirect("/");
}
