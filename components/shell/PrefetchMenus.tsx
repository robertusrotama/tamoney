import Link from "next/link";

/** Every menu page the signed-in shell links to. */
export const MENU_ROUTES = ["/", "/budget", "/rencana", "/analitik", "/dompet", "/pengaturan"];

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
