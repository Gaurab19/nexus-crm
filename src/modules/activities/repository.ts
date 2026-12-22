import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db, type Executor } from "@/db";
import { activities, users } from "@/db/schema";
import type { WorkspaceContext } from "@/modules/organizations/context";

export type Subject = { companyId: string } | { contactId: string } | { dealId: string };

/** Pass the transaction of the change being recorded, so that history can't disagree with the data. */
export async function recordActivity(
  tx: Executor,
  context: WorkspaceContext,
  type: typeof activities.$inferInsert.type,
  subject: Subject,
  payload: typeof activities.$inferInsert.payload,
) {
  await tx
    .insert(activities)
    .values({ organizationId: context.organization.id, actorUserId: context.userId, type, payload, ...subject });
}

export async function findActivities(organizationId: string, subject: Partial<Record<"companyId" | "contactId" | "dealId", string>>, limit: number) {
  return db
    .select({
      id: activities.id,
      type: activities.type,
      payload: activities.payload,
      companyId: activities.companyId,
      contactId: activities.contactId,
      dealId: activities.dealId,
      createdAt: activities.createdAt,
      actor: users.name,
    })
    .from(activities)
    .innerJoin(users, eq(users.id, activities.actorUserId))
    .where(
      and(
        eq(activities.organizationId, organizationId),
        subject.companyId ? eq(activities.companyId, subject.companyId) : undefined,
        subject.contactId ? eq(activities.contactId, subject.contactId) : undefined,
        subject.dealId ? eq(activities.dealId, subject.dealId) : undefined,
      ),
    )
    .orderBy(desc(activities.id))
    .limit(limit);
}
export type Activity = Awaited<ReturnType<typeof findActivities>>[number];
