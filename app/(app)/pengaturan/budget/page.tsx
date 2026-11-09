import { redirect } from "next/navigation";

/** Budget settings now live in Pengaturan's right-hand pane. */
export default function BudgetSettingsPage() {
  redirect("/pengaturan?tab=budget");
}
