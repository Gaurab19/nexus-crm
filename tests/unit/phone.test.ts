import { expect, test } from "vitest";
import { formatPhone, normalizePhone, phoneProblem } from "@/lib/phone";
import { createContactSchema } from "@/modules/contacts/schemas";

test.each([
  ["9812345678", "+9779812345678"],
  ["981-234 5678", "+9779812345678"],
  ["+977 9812345678", "+9779812345678"],
  ["9779812345678", "+9779812345678"],
  ["+91 98765 43210", "+919876543210"],
  ["+1 (415) 555-0100", "+14155550100"],
])("%s is saved as %s", (typed, saved) => {
  expect(normalizePhone(typed)).toBe(saved);
});

test.each(["981234567", "98123456789", "0981234567", "+977981234567", "+97798123456789", "+999 9812345678", "98123abcde", "call me"])("%s is refused", (typed) => {
  expect(createContactSchema.safeParse({ name: "A", phone: typed }).success).toBe(false);
});

test("blank clears a number and leaving it out changes nothing", () => {
  expect(createContactSchema.parse({ name: "A", phone: " " }).phone).toBeNull();
  expect(createContactSchema.parse({ name: "A" }).phone).toBeUndefined();
});

test("explains what is wrong, and shows older numbers as they are", () => {
  expect(phoneProblem("98123")).toBe("Enter 10 digits. This has 5.");
  expect(phoneProblem("0812345678")).toMatch(/Leave out the 0/);
  expect(phoneProblem("9812345678")).toBeUndefined();
  expect(formatPhone("+9779812345678")).toBe("+977 9812345678");
  expect(formatPhone("ext. 12")).toBe("ext. 12");
});
