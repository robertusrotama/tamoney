"use client";

import { AmountInput } from "@/components/ui/AmountInput";
import { Button } from "@/components/ui/Button";
import { DateField } from "@/components/ui/DateField";
import { Dialog, useDialog } from "@/components/ui/Dialog";
import { Field, FormError } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Money } from "@/components/ui/Money";
import { Picker } from "@/components/ui/Picker";
import { useFormDone } from "@/components/ui/useFormDone";
import { WALLET_ICON } from "@/components/wallets/style";
import { saveTransfer } from "@/lib/actions/transactions";
import type { GoalWithProgress } from "@/lib/goals";
import { todayWib } from "@/lib/reports";
import type { Wallet } from "@/lib/types";

type Mode = "setor" | "tarik";

/** Setor = transfer into the goal's wallet; Tarik = out of it. Both are transfers tagged with goal_id. */
function GoalMoneyForm({ goal, wallets, mode, onDone }: { goal: GoalWithProgress; wallets: Wallet[]; mode: Mode; onDone: () => void }) {
  const { state, pending, onSubmit } = useFormDone(saveTransfer, onDone);
  const today = todayWib();
  const goalWallet = wallets.find((w) => w.id === goal.wallet_id);
  // The goal's own wallet is a choice too: then setor/tarik only earmarks, the money doesn't move.
  const others = wallets.map((w) => ({
    value: w.id,
    label: w.id === goal.wallet_id ? `${w.name} (${mode === "setor" ? "sisihkan saja" : "lepas saja"})` : w.name,
    icon: WALLET_ICON[w.type],
  }));
  const suggested = mode === "setor" ? Math.max(0, goal.need - goal.depositedThisPeriod) : 0;
  const otherSide = mode === "setor" ? "wallet_id" : "to_wallet_id";

  return (
    <form method="post" onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="goal_id" value={goal.id} />
      <input type="hidden" name="goal_withdraw" value={mode === "tarik" ? "1" : "0"} />
      <input type="hidden" name={mode === "setor" ? "to_wallet_id" : "wallet_id"} value={goal.wallet_id} />
      <input type="hidden" name="note" value={`${mode === "setor" ? "Setor" : "Tarik"} ${goal.name}`} />
      <div className="flex items-center gap-3 rounded-[20px] bg-surface-dim/60 px-3.5 py-2.5">
        {goal.cover_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={goal.cover_url} alt="" className="size-10 shrink-0 rounded-[12px] object-cover" />
        )}
        <div className="min-w-0">
          <p className="truncate text-[17px] font-semibold">{goal.name}</p>
          <p className="text-[13px] text-on-surface-variant">
            Terkumpul <Money value={goal.saved} /> di {goalWallet?.name ?? "dompet goal"}
          </p>
        </div>
      </div>
      <AmountInput name="amount" defaultValue={suggested || undefined} large round />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={mode === "setor" ? "Dari dompet" : "Ke dompet"}>
          <Picker
            name={otherSide}
            label={mode === "setor" ? "Dari dompet" : "Ke dompet"}
            placeholder="Pilih dompet"
            defaultValue={mode === "setor" && goal.source_wallet_id && others.some((o) => o.value === goal.source_wallet_id) ? goal.source_wallet_id : ""}
            round
            options={others}
          />
        </Field>
        <Field label="Tanggal">
          <DateField name="occurred_at" label="Tanggal" today={today} defaultValue={today} round />
        </Field>
      </div>
      <FormError message={state.error} />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Menyimpan…" : mode === "setor" ? "Setor" : "Tarik"}
      </Button>
    </form>
  );
}

/** Setor/Tarik button + dialog; reused by the notification panel. wallets = active wallets. */
export function GoalMoneyButton({
  goal,
  wallets,
  mode,
  size = "sm",
  variant,
  className,
}: {
  goal: GoalWithProgress;
  wallets: Wallet[];
  mode: Mode;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "tonal" | "outline" | "ghost";
  className?: string;
}) {
  const d = useDialog();
  const v = variant ?? (mode === "setor" ? "tonal" : "ghost");
  return (
    <>
      <Button variant={v} size={size} className={className} onClick={d.show}>
        <Icon name={mode === "setor" ? "arrow_downward" : "arrow_upward"} className="text-[17px]" />
        {mode === "setor" ? "Setor" : "Tarik"}
      </Button>
      <Dialog open={d.open} origin={d.origin} onClose={d.close} title={mode === "setor" ? "Setor ke goal" : "Tarik dari goal"}>
        <GoalMoneyForm goal={goal} wallets={wallets} mode={mode} onDone={d.close} />
      </Dialog>
    </>
  );
}
