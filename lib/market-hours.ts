const WIB_MS = 7 * 60 * 60 * 1000;

/** IDX is trading Monday–Friday, about 09:00–16:15 WIB. Holidays aren't known: the price just stays put. */
export function isMarketOpen(now: Date = new Date()): boolean {
  const wib = new Date(now.getTime() + WIB_MS);
  const day = wib.getUTCDay();
  const minutes = wib.getUTCHours() * 60 + wib.getUTCMinutes();
  return day >= 1 && day <= 5 && minutes >= 9 * 60 && minutes <= 16 * 60 + 15;
}
