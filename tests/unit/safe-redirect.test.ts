import { expect, test } from "vitest";
import { safeRedirectPath } from "@/lib/safe-redirect";

test("keeps a path on this site", () => {
  expect(safeRedirectPath("/w/acme?tab=1#top")).toBe("/w/acme?tab=1#top");
});

test.each([
  "https://evil.example",
  "//evil.example",
  "/\\evil.example",
  "/\t/evil.example",
  "javascript:alert(1)",
  "w/acme",
  "",
  undefined,
  ["/a", "/b"],
])("falls back for %j", (value) => {
  expect(safeRedirectPath(value)).toBe("/");
});
