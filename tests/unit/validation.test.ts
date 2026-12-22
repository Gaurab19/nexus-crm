import { expect, test } from "vitest";
import { createCompanySchema } from "@/modules/companies/schemas";
import { createContactSchema, updateContactSchema } from "@/modules/contacts/schemas";

const website = (value: string) => createCompanySchema.safeParse({ name: "Acme", website: value });

test("adds https to a bare domain", () => {
  expect(website("example.com").data?.website).toBe("https://example.com");
});

test.each(["javascript:alert(1)", "data:text/html,hi", "ftp://example.com", "not a site"])("rejects website %j", (value) => {
  expect(website(value).success).toBe(false);
});

test("a blank field clears the value, a missing one leaves it alone", () => {
  expect(updateContactSchema.parse({ email: "", companyId: "" })).toEqual({ email: null, companyId: null });
  expect(updateContactSchema.safeParse({}).success).toBe(false);
});

test("rejects a malformed email", () => {
  expect(createContactSchema.safeParse({ name: "Ada", email: "ada@" }).success).toBe(false);
});
