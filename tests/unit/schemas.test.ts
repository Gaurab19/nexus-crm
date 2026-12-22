import { describe, expect, test } from "vitest";
import { createOrganizationSchema, slugify } from "@/modules/organizations/schemas";

describe("slugify", () => {
  test.each([
    ["Acme Inc.", "acme-inc"],
    ["  Café  Zürich ", "cafe-zurich"],
    ["--A & B--", "a-b"],
    ["日本", ""],
  ])("%j becomes %j", (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });

  test("never ends in a hyphen after being cut to length", () => {
    expect(slugify(`${"a".repeat(47)} b`)).toBe("a".repeat(47));
  });
});

describe("createOrganizationSchema", () => {
  test("trims the name", () => {
    expect(createOrganizationSchema.parse({ name: "  Acme ", slug: "acme" }).name).toBe("Acme");
  });

  test.each(["ab", "Acme", "a--b", "-acme", "acme-", "acme/x", "a".repeat(49)])("rejects slug %j", (slug) => {
    expect(createOrganizationSchema.safeParse({ name: "Acme", slug }).success).toBe(false);
  });

  test("rejects a blank name", () => {
    expect(createOrganizationSchema.safeParse({ name: "   ", slug: "acme" }).success).toBe(false);
  });
});
