"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition, type FormEvent } from "react";
import { useT } from "@/components/I18n";
import { Button, IconButton } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { FormError, Input } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { IconPicker } from "@/components/ui/IconPicker";
import { Segmented } from "@/components/ui/Segmented";
import { addSubcategory, deleteCategory, deleteSubcategory, saveCategory } from "@/lib/actions/categories";
import type { ActionState } from "@/lib/actions/state";
import type { Category } from "@/lib/types";

type Kind = Category["kind"];

const Spin = () => <Icon name="progress_activity" className="animate-spin text-[16px]" />;

/** Runs a server action; keeps its error (if any) for the form that started it. */
function useRun() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const run = (fn: () => Promise<ActionState>, then?: () => void) =>
    start(async () => {
      const res = await fn();
      setError(res.error);
      if (!res.error) then?.();
    });
  return { pending, error, run };
}

function CategoryRow({ c, open, onToggle }: { c: Category; open: boolean; onToggle: () => void }) {
  const t = useT();
  const [name, setName] = useState(c.name);
  const [icon, setIcon] = useState(c.icon);
  const [sub, setSub] = useState("");
  const { pending, error, run } = useRun();
  const [confirm, dialog] = useConfirm();
  const dirty = name.trim() !== c.name || icon !== c.icon;

  const remove = async () => {
    const ok = await confirm({
      title: t("Hapus {name}?", { name: c.name }),
      message: t("Kategori yang sudah dipakai transaksi atau tagihan tidak bisa dihapus."),
      confirmLabel: t("Hapus"),
      destructive: true,
    });
    if (ok) run(() => deleteCategory(c.id));
  };
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (sub.trim()) run(() => addSubcategory({ category_id: c.id, name: sub }), () => setSub(""));
  };

  return (
    <div>
      {dialog}
      <button type="button" onClick={onToggle} aria-expanded={open} data-cursor="block" className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-on-surface/5 active:bg-on-surface/10 focus-visible:bg-on-surface/5 focus-visible:outline-none">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-primary-container text-primary">
          <Icon name={c.icon} className="text-[20px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px]">{c.name}</span>
          <span className="block text-[13px] text-on-surface-variant">{t("{n} subkategori", { n: c.subcategories.length })}</span>
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ type: "spring", bounce: 0, duration: 0.35 }} className="flex text-on-surface-variant">
          <Icon name="expand_more" className="text-[22px]" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", bounce: 0, duration: 0.35 }}
            className="overflow-hidden"
          >
            <div className="space-y-4 px-4 pt-3 pb-4">
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (dirty) run(() => saveCategory({ id: c.id, kind: c.kind, name, icon }));
                }}
              >
                <IconPicker value={icon} onChange={setIcon} label={c.name} />
                <div className="min-w-0 flex-1">
                  <Input aria-label={t("Nama kategori")} value={name} maxLength={50} onChange={(e) => setName(e.target.value)} className="h-10" />
                </div>
                {dirty && (
                  <Button type="submit" size="sm" disabled={pending} className="gap-1.5">
                    {pending && <Spin />}
                    {t("Simpan")}
                  </Button>
                )}
                <IconButton type="button" aria-label={t("Hapus {name}", { name: c.name })} onClick={remove} disabled={pending}>
                  <Icon name="delete" className="text-[20px]" />
                </IconButton>
              </form>

              <div>
                <p className="mb-2 text-[13px] font-medium text-on-surface-variant">{t("Subkategori")}</p>
                <ul className="flex flex-wrap gap-2">
                  {c.subcategories.map((s) => (
                    <li key={s.id} className="flex h-8 items-center gap-1 rounded-full bg-card pr-1 pl-3 text-[14px]">
                      {s.name}
                      <button
                        type="button"
                        aria-label={t("Hapus {name}", { name: s.name })}
                        onClick={() => run(() => deleteSubcategory(s.id))}
                        className="flex size-6 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-dim focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                      >
                        <Icon name="close" className="text-[14px]" />
                      </button>
                    </li>
                  ))}
                </ul>
                <form onSubmit={add} className="mt-3 flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <Input aria-label={t("Tambah subkategori")} placeholder={t("Tambah subkategori")} value={sub} maxLength={50} onChange={(e) => setSub(e.target.value)} className="h-10" />
                  </div>
                  <Button type="submit" size="sm" variant="tonal" disabled={pending || !sub.trim()} className="gap-1.5">
                    {pending && <Spin />}
                    {t("Tambah")}
                  </Button>
                </form>
              </div>
              <FormError message={error} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Pengaturan → Kategori: add, rename, re-icon and delete categories; each one's subcategories are the Catatan chips in Catat. */
export function CategorySettings({ categories }: { categories: Category[] }) {
  const t = useT();
  const [kind, setKind] = useState<Kind>("expense");
  const [open, setOpen] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("more_horiz");
  const { pending, error, run } = useRun();
  const shown = categories.filter((c) => c.kind === kind);

  return (
    <div className="space-y-4">
      <Segmented
        pill
        value={kind}
        onChange={(k) => (setKind(k), setOpen(null))}
        options={[
          { value: "expense", label: t("Pengeluaran") },
          { value: "income", label: t("Pemasukan") },
        ]}
      />
      <div className="divide-y divide-outline overflow-hidden rounded-[16px] bg-inset">
        {shown.map((c) => (
          <CategoryRow key={c.id} c={c} open={open === c.id} onToggle={() => setOpen(open === c.id ? null : c.id)} />
        ))}
      </div>

      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveCategory({ kind, name, icon }), () => (setName(""), setIcon("more_horiz")));
        }}
      >
        <div className="flex items-center gap-2 rounded-[16px] bg-inset p-3">
          <IconPicker value={icon} onChange={setIcon} label={t("Kategori baru")} />
          <div className="min-w-0 flex-1">
            <Input aria-label={t("Nama kategori")} placeholder={t("Kategori baru")} value={name} maxLength={50} onChange={(e) => setName(e.target.value)} className="h-10" />
          </div>
          <Button type="submit" disabled={pending || !name.trim()} className="gap-1.5">
            {pending ? <Spin /> : <Icon name="add" className="text-[18px]" />} {t("Tambah")}
          </Button>
        </div>
        <FormError message={error} />
      </form>
    </div>
  );
}
