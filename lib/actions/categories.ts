"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { categorySchema, firstError, subcategorySchema } from "@/lib/validation";
import type { ActionState } from "./state";

const FAILED = { error: "Gagal menyimpan, coba lagi" };
const done = (): ActionState => (revalidatePath("/", "layout"), { ok: true });

/** Add a category (no id) or change a category's name and icon. */
export async function saveCategory(input: unknown): Promise<ActionState> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { id, kind, name, icon } = parsed.data;
  const { supabase } = await requireUser();
  const { error } = id ? await supabase.from("categories").update({ name, icon }).eq("id", id) : await supabase.from("categories").insert({ kind, name, icon });
  if (error) return error.code === "23505" ? { error: "Nama kategori sudah ada" } : FAILED;
  return done();
}

/** Transactions and bills keep pointing at their category (on delete restrict): a used one cannot be deleted. */
export async function deleteCategory(id: string): Promise<ActionState> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return error.code === "23503" ? { error: "Kategori masih dipakai transaksi atau tagihan, jadi tidak bisa dihapus" } : FAILED;
  return done();
}

export async function addSubcategory(input: unknown): Promise<ActionState> {
  const parsed = subcategorySchema.safeParse(input);
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("subcategories").insert(parsed.data);
  if (error) return error.code === "23505" ? { error: "Subkategori sudah ada" } : FAILED;
  return done();
}

export async function deleteSubcategory(id: string): Promise<ActionState> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("subcategories").delete().eq("id", id);
  return error ? FAILED : done();
}
