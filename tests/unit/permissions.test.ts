import { expect, test } from "vitest";
import { can } from "@/modules/organizations/permissions";

test.each([
  ["owner", true],
  ["admin", true],
  ["member", false],
] as const)("%s can update the organization: %s", (role, expected) => {
  expect(can(role, "organization:update")).toBe(expected);
});

test.each(["owner", "admin", "member"] as const)("%s can read members", (role) => {
  expect(can(role, "members:read")).toBe(true);
});
