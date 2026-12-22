import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { db } from "@/db";
import { accounts, organizationMembers, organizations, users } from "@/db/schema";
import { createOrganization } from "@/modules/organizations/service";
import { addMember, createUser, createWorkspace, uniqueSlug } from "../support/factories";

/** PostgreSQL error codes: https://www.postgresql.org/docs/current/errcodes-appendix.html */
const failsWith = (code: string) => ({ cause: expect.objectContaining({ code }) });

describe("transactions", () => {
  test("if the owner can't be added, the workspace isn't created either", async () => {
    const slug = uniqueSlug();
    await expect(createOrganization(randomUUID(), { name: "Acme", slug })).rejects.toMatchObject(failsWith("23503"));
    expect(await db.select().from(organizations).where(eq(organizations.slug, slug))).toEqual([]);
  });
});

describe("constraints hold even when the application is bypassed", () => {
  test("malformed slug", async () => {
    const insert = db.insert(organizations).values({ name: "Acme", slug: "Not Valid" });
    await expect(insert).rejects.toMatchObject(failsWith("23514"));
  });

  test("duplicate membership", async () => {
    const user = await createUser();
    const workspace = await createWorkspace(user.id);
    await expect(addMember(workspace.id, user.id, "member")).rejects.toMatchObject(failsWith("23505"));
  });

  test("deleting a user who still belongs to a workspace", async () => {
    const user = await createUser();
    await createWorkspace(user.id);
    const deletion = db.delete(users).where(eq(users.id, user.id));
    await expect(deletion).rejects.toMatchObject(failsWith("23001"));
  });

  test("deleting a workspace removes its memberships but not its users", async () => {
    const user = await createUser();
    const workspace = await createWorkspace(user.id);
    await db.delete(organizations).where(eq(organizations.id, workspace.id));

    const memberships = await db.select().from(organizationMembers).where(eq(organizationMembers.userId, user.id));
    expect(memberships).toEqual([]);
    expect(await db.select().from(users).where(eq(users.id, user.id))).toHaveLength(1);
  });
});

test("passwords are stored hashed", async () => {
  const user = await createUser();
  const [account] = await db.select().from(accounts).where(eq(accounts.userId, user.id));
  expect(account.password).toBeTruthy();
  expect(account.password).not.toContain("correct-horse-battery");
});
