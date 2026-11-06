import Link from "next/link";
import { NAV_ITEMS } from "./active";

/** The menu pages the nav links to (and so prefetches). Not /pengaturan: it hides in the account menu, which prefetches nothing, so waiting for it always ran Warmup out its full 15 s. */
export const MENU_ROUTES: string[] = NAV_ITEMS.map((i) => i.href);

/**
 * Full prefetch of each menu (data included) while the first-load screen plays, so switching menus
 * later shows the page at once instead of its skeleton. Off-screen and hidden from assistive tech.
 */
export function PrefetchMenus() {
  return (
    <div aria-hidden className="pointer-events-none fixed top-0 left-0 h-px w-px overflow-hidden opacity-0">
      {MENU_ROUTES.map((href) => (
        <Link key={href} href={href} prefetch tabIndex={-1}>
          {href}
        </Link>
      ))}
    </div>
  );
}
