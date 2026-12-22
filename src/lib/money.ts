/** All of these have two decimal places. Adding one that doesn't, such as JPY, means changing this file. */
export const CURRENCIES = ["USD", "EUR", "GBP", "AUD", "INR", "MYR", "NPR", "SGD"] as const;

export type Currency = (typeof CURRENCIES)[number];

/** "1234.5" → 123450. Works on the digits, because 1.15 * 100 is 114.99999999999999 in floating point. */
export function parseMoney(value: string): number | null {
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

/** 123450 → "1234.50", for form fields. */
export function moneyInput(minor: number): string {
  return `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, "0")}`;
}

/** Rupee amounts are grouped the way they are read in Nepal and India: 12,34,567. */
export function formatMoney(minor: number, currency: string): string {
  return new Intl.NumberFormat(currency === "NPR" || currency === "INR" ? "en-IN" : "en", {
    style: "currency",
    currency,
    minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
  }).format(minor / 100);
}

export type Total = { currency: string; minor: number };

/** Adds up per currency. A single sum of dollars and euros would be a meaningless number. */
export function totalsByCurrency(items: { valueMinor: number; currency: string }[]): Total[] {
  const totals = new Map<string, number>();
  for (const { currency, valueMinor } of items) totals.set(currency, (totals.get(currency) ?? 0) + valueMinor);
  return [...totals].map(([currency, minor]) => ({ currency, minor })).sort((a, b) => b.minor - a.minor);
}

export function formatTotals(totals: Total[]): string {
  return totals.length ? totals.map(({ minor, currency }) => formatMoney(minor, currency)).join(" + ") : "0";
}
