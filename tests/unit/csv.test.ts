import { expect, test } from "vitest";
import { parseCsv, toCsv } from "@/lib/csv";
import { formatMoney } from "@/lib/money";

test("reads quotes, commas, line breaks, blank lines and Windows endings", () => {
  expect(parseCsv('\uFEFFName,Note\r\n"Rai, Sita","says ""hi""\nthen leaves"\r\n\r\nHari,\r\n')).toEqual([
    ["Name", "Note"],
    ["Rai, Sita", 'says "hi"\nthen leaves'],
    ["Hari", ""],
  ]);
});

test("what is written can be read back", () => {
  const rows = [["सीता", 'a "b", c\nd'], ["x", ""]];
  expect(parseCsv(toCsv(["h1", "h2"], rows))).toEqual([["h1", "h2"], ...rows]);
});

test("formulas become text, and phone numbers are left alone", () => {
  const csv = toCsv(["h"], [["=1+1"], ["@SUM(A1)"], ["-2"], ["+977 9812345678"], ["+977 9812345678+1"]]);
  expect(parseCsv(csv).flat()).toEqual(["h", "'=1+1", "'@SUM(A1)", "'-2", "+977 9812345678", "'+977 9812345678+1"]);
});

test("rupees are grouped in lakhs, dollars in thousands", () => {
  expect(formatMoney(123456700, "NPR").replace(/\s/g, " ")).toBe("NPR 12,34,567");
  expect(formatMoney(123456700, "USD")).toBe("$1,234,567");
});
