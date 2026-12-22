import "server-only";
import { and, count, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db, type Executor, type Transaction } from "@/db";
import { invitations, organizationMembers, organizations, users } from "@/db/schema";
import type { Role } from "./permissions";

const isMember = (organizationId: string, userId: string) =>
  and(eq(organizationMembers.organizationId, organizationId), eq(organizationMembers.userId, userId));

/** Membership changes in one workspace take turns, so "is this the last owner?" can't be answered twice at once. */
export async function lockTeam(tx: Transaction, organizationId: string) {
  await tx.select({ id: organizations.id }).from(organizations).where(eq(organizations.id, organizationId)).for("update");
}

export async function findRole(executor: Executor, organizationId: string, userId: string): Promise<Role | undefined> {
  const [row] = await executor
    .select({ role: organizationMembers.role })
    .from(organizationMembers)
    .where(isMember(organizationId, userId));
  return row?.role;
}

export async function countOwners(tx: Transaction, organizationId: string) {
  const [row] = await tx
    .select({ total: count() })
    .from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, organizationId), eq(organizationMembers.role, "owner")));
  return row.total;
}

export async function updateRole(tx: Transaction, organizationId: string, userId: string, role: Role) {
  await tx.update(organizationMembers).set({ role }).where(isMember(organizationId, userId));
}

export async function deleteMember(tx: Transaction, organizationId: string, userId: string) {
  await tx.delete(organizationMembers).where(isMember(organizationId, userId));
}

export async function isEmailMember(organizationId: string, email: string) {
  const rows = await db
    .select({ id: users.id })
    .from(organizationMembers)
    .innerJoin(users, eq(users.id, organizationMembers.userId))
    .where(and(eq(organizationMembers.organizationId, organizationId), eq(sql`lower(${users.email})`, email)));
  return rows.length > 0;
}

export async function findPendingInvitations(organizationId: string) {
  return db
    .select({ id: invitations.id, email: invitations.email, role: invitations.role, expiresAt: invitations.expiresAt })
    .from(invitations)
    .where(and(eq(invitations.organizationId, organizationId), isNull(invitations.acceptedAt)))
    .orderBy(desc(invitations.id));
}

export async function replaceInvitation(values: Omit<typeof invitations.$inferInsert, "id">) {
  const [row] = await db
    .insert(invitations)
    .values(values)
    .onConflictDoUpdate({
      target: [invitations.organizationId, invitations.email],
      targetWhere: isNull(invitations.acceptedAt),
      // A new secret replaces the old one, so an earlier link stops working.
      set: { role: values.role, tokenHash: values.tokenHash, invitedByUserId: values.invitedByUserId, expiresAt: values.expiresAt, updatedAt: new Date() },
    })
    .returning({ id: invitations.id, email: invitations.email, role: invitations.role, expiresAt: invitations.expiresAt });
  return row;
}

export async function deleteInvitation(tx: Executor, organizationId: string, id: string) {
  await tx
    .delete(invitations)
    .where(and(eq(invitations.organizationId, organizationId), eq(invitations.id, id), isNull(invitations.acceptedAt)));
}

export async function findInvitation(organizationId: string, id: string) {
  const [row] = await db
    .select({ id: invitations.id, role: invitations.role })
    .from(invitations)
    .where(and(eq(invitations.organizationId, organizationId), eq(invitations.id, id), isNull(invitations.acceptedAt)));
  return row;
}

const usable = (tokenHash: string) =>
  and(eq(invitations.tokenHash, tokenHash), isNull(invitations.acceptedAt), gt(invitations.expiresAt, sql`now()`));

export async function findUsableInvitation(tokenHash: string) {
  const [row] = await db
    .select({ email: invitations.email, role: invitations.role, organization: organizations.name, inviter: users.name })
    .from(invitations)
    .innerJoin(organizations, eq(organizations.id, invitations.organizationId))
    .innerJoin(users, eq(users.id, invitations.invitedByUserId))
    .where(usable(tokenHash));
  return row;
}

/** Checks and consumes in one statement, so two clicks at once can't both succeed. */
export async function consumeInvitation(tx: Transaction, tokenHash: string, email: string) {
  const [row] = await tx
    .update(invitations)
    .set({ acceptedAt: new Date() })
    .where(and(usable(tokenHash), eq(invitations.email, email)))
    .returning({ organizationId: invitations.organizationId, role: invitations.role });
  if (!row) return undefined;
  const [organization] = await tx.select({ slug: organizations.slug }).from(organizations).where(eq(organizations.id, row.organizationId));
  return { ...row, slug: organization.slug };
}

export async function joinOrganization(tx: Transaction, organizationId: string, userId: string, role: Role) {
  // Already a member? Keep the role they have.
  await tx.insert(organizationMembers).values({ organizationId, userId, role }).onConflictDoNothing();
  // The secret was only ever sent to this address, so having it proves that the address is theirs.
  await tx.update(users).set({ emailVerified: true }).where(eq(users.id, userId));
}
