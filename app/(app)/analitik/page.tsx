import { redirect } from "next/navigation";
import { redirectUrl } from "@/lib/redirects";

/** Analitik moved to the home page; old links and bookmarks keep their filters and period. */
export default async function AnalitikPage({ searchParams }: PageProps<"/analitik">) {
  redirect(redirectUrl("/", await searchParams));
}
