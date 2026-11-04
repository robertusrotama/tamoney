const PREFIX = /^(qris|trf|transfer|pembayaran|payment)\s+/;
const MONTHS = ["jan", "feb", "mar", "apr", "mei|may", "jun", "jul", "agu|aug", "sep", "okt|oct", "nov", "des|dec"];

export function normalizeMerchant(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim().replace(PREFIX, "");
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Wall-clock time in Jakarta as an ISO string; month is an Indonesian or English name/abbreviation. */
export function jakartaIso(day: number, monthName: string, year: number, hh: number, mm: number): string {
  const key = monthName.toLowerCase().slice(0, 3);
  const i = MONTHS.findIndex((m) => m.split("|").includes(key));
  if (i < 0) throw new Error(`Unknown month: ${monthName}`);
  return `${year}-${pad(i + 1)}-${pad(day)}T${pad(hh)}:${pad(mm)}:00+07:00`;
}
