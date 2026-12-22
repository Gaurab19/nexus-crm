import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db, type Executor } from "@/db";
import { organizationMembers, organizations, users } from "@/db/schema";
import type { Currency } from "@/lib/money";
import type { Role } from "./permissions";

const organizationColumns = {
  id: organizations.id,
  name: organizations.name,
  slug: organizations.slug,
  currency: organizations.currency,
  createdAt: organizations.createdAt,
};

export async function insertOrganization(executor: Executor, values: { name: string; slug: string }) {
  const [row] = await executor.insert(organizations).values(values).returning(organizationColumns);
  return row;
}

export async function insertMember(
  executor: Executor,
  values: { organizationId: string; userId: string; role: Role },
) {
  await executor.insert(organizationMembers).values(values);
}

export async function updateOrganizationRow(organizationId: string, values: { name?: string; currency?: Currency }) {
  const [row] = await db
    .update(organizations)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(organizations.id, organizationId))
    .returning(organizationColumns);
  return row;
}

/** One query for both facts, so "no such workspace" and "not your workspace" can't be told apart. */
export async function findMembership(userId: string, slug: string) {
  const [row] = await db
    .select({ organization: organizationColumns, role: organizationMembers.role })
    .from(organizationMembers)
    .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
    .where(and(eq(organizationMembers.userId, userId), eq(organizations.slug, slug)));
  return row;
}

export async function findOrganizationsForUser(userId: string) {
  return db
    .select({ ...organizationColumns, role: organizationMembers.role })
    .from(organizationMembers)
    .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
    .where(eq(organizationMembers.userId, userId))
    .orderBy(asc(organizations.name), asc(organizations.id));
}

export async function findMembers(organizationId: string) {
  return db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      role: organizationMembers.role,
      joinedAt: organizationMembers.createdAt,
    })
    .from(organizationMembers)
    .innerJoin(users, eq(users.id, organizationMembers.userId))
    .where(eq(organizationMembers.organizationId, organizationId))
    .orderBy(asc(organizationMembers.createdAt), asc(users.id));
}
