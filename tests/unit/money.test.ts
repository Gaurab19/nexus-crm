import { expect, test } from "vitest";
import { formatTotals, moneyInput, parseMoney, totalsByCurrency } from "@/lib/money";

test.each([
  ["1200", 120000],
  ["1200.5", 120050],
  ["1.15", 115], // 1.15 * 100 is 114.99999999999999
  ["0", 0],
  [" 7.05 ", 705],
])("%j is %i minor units", (text, minor) => {
  expect(parseMoney(text)).toBe(minor);
});

test.each(["", "-5", "1,200", "1.234", "abc", "1e5", "1234567890123"])("rejects %j", (text) => {
  expect(parseMoney(text)).toBeNull();
});

test("an amount survives being shown in a form and read back", () => {
  for (const minor of [0, 5, 99, 100, 120050]) expect(parseMoney(moneyInput(minor))).toBe(minor);
});

test("different currencies are never added together", () => {
  const totals = totalsByCurrency([
    { valueMinor: 10000, currency: "USD" },
    { valueMinor: 5000, currency: "USD" },
    { valueMinor: 7000, currency: "EUR" },
  ]);
  expect(formatTotals(totals)).toBe("$150 + €70");
});
