import { redirect } from "next/navigation";
import { redirectUrl } from "@/lib/redirects";

/** Budget is now a tab of Rencana; old links and bookmarks keep their period. */
export default async function BudgetPage({ searchParams }: PageProps<"/budget">) {
  redirect(redirectUrl("/rencana", await searchParams, { tab: "budget" }));
}
