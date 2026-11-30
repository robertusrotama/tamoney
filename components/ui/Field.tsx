"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { useT } from "@/components/I18n";
import { IconButton } from "./Button";
import { Ring, useFocusWithin } from "./FocusRing";
import { Icon } from "./Icon";
import { InfoTip } from "./InfoTip";

/**
 * The one field look shared by every input-like control (Input, AmountInput, Picker, DateField,
 * PasswordField, SearchField): 48px tall pill-rounded fill; the blue focus ring is <Ring> (FocusRing.tsx).
 */
export const fieldClass =
  "relative w-full h-12 rounded-[14px] bg-surface-dim px-4 text-[17px] text-on-surface outline-none placeholder:text-on-surface-variant disabled:opacity-50";
/** @deprecated name kept for existing imports */
export const inputClass = fieldClass;

/** `info` = help text behind an ⓘ tooltip next to the label. `error` = what is missing: red outline round the control and the message under it. */
export function Field({ label, children, hint, info, error, bare }: { label: string; children: ReactNode; hint?: string; info?: string; error?: string; /** no label row (the control says what it is itself); `label` still names it for screen readers */ bare?: boolean }) {
  return (
    <label className="block space-y-1.5" data-invalid={error ? "" : undefined}>
      <span className={bare ? "sr-only" : `flex items-baseline justify-between px-1 text-[13px] font-medium ${error ? "text-negative" : "text-on-surface-variant"}`}>
        <span className="flex items-center gap-1">
          {label}
          {info && <InfoTip text={info} />}
        </span>
        {hint && <span className="font-normal">{hint}</span>}
      </span>
      <span className={error ? `block ${bare ? "rounded-full" : "rounded-[14px]"} ring-2 ring-negative` : "contents"}>{children}</span>
      {error && (
        <span role="alert" className="block px-1 text-[13px] text-negative">
          {error}
        </span>
      )}
    </label>
  );
}

export function Input({ className = "", ...props }: ComponentProps<"input">) {
  const { focused, focusProps } = useFocusWithin();
  return (
    <span {...focusProps} className={`${fieldClass} flex items-center ${className}`}>
      <input {...props} className="h-full w-full min-w-0 bg-transparent outline-none placeholder:text-on-surface-variant disabled:opacity-50" />
      <Ring on={focused} />
    </span>
  );
}

/** Password with a show/hide toggle inside the field. */
export function PasswordField(props: Omit<ComponentProps<"input">, "type">) {
  const [show, setShow] = useState(false);
  const t = useT();
  const { focused, focusProps } = useFocusWithin();
  return (
    <div {...focusProps} className={`${fieldClass} flex items-center gap-2 pr-1.5`}>
      <Ring on={focused} />
      <input {...props} type={show ? "text" : "password"} className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-on-surface-variant" />
      <IconButton onClick={() => setShow((s) => !s)} aria-label={show ? t("Sembunyikan password") : t("Tampilkan password")} aria-pressed={show}>
        <Icon name={show ? "visibility_off" : "visibility"} className="text-[20px]" />
      </IconButton>
    </div>
  );
}

/** Server messages are Indonesian keys; shown in the UI language. */
export function FormError({ message }: { message?: string }) {
  const t = useT();
  if (!message) return null;
  return (
    <p role="alert" className="flex items-center gap-2 rounded-[12px] bg-negative-container px-4 py-3 text-[15px] text-negative">
      <Icon name="error" className="text-[18px]" filled />
      {t(message)}
    </p>
  );
}
