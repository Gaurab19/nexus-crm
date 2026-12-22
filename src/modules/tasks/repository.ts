import "server-only";
import { and, asc, count, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db, type Executor } from "@/db";
import { contacts, deals, tasks, users } from "@/db/schema";
import type { TaskFilters } from "./schemas";

const columns = {
  id: tasks.id,
  title: tasks.title,
  dueOn: tasks.dueOn,
  priority: tasks.priority,
  assigneeUserId: tasks.assigneeUserId,
  contactId: tasks.contactId,
  dealId: tasks.dealId,
  completedAt: tasks.completedAt,
};
type TaskValues = Omit<typeof tasks.$inferInsert, "id" | "organizationId">;
const byId = (organizationId: string, id: string) => and(eq(tasks.organizationId, organizationId), eq(tasks.id, id));

export async function findTasks(organizationId: string, { status = "open", assigneeUserId, contactId, dealId, limit = 200 }: TaskFilters) {
  return db
    .select({ ...columns, assigneeName: users.name, contactName: contacts.name, dealName: deals.name })
    .from(tasks)
    .leftJoin(users, eq(users.id, tasks.assigneeUserId))
    .leftJoin(contacts, and(eq(contacts.organizationId, tasks.organizationId), eq(contacts.id, tasks.contactId)))
    .leftJoin(deals, and(eq(deals.organizationId, tasks.organizationId), eq(deals.id, tasks.dealId)))
    .where(
      and(
        eq(tasks.organizationId, organizationId),
        status === "done" ? isNotNull(tasks.completedAt) : isNull(tasks.completedAt),
        assigneeUserId ? eq(tasks.assigneeUserId, assigneeUserId) : undefined,
        contactId ? eq(tasks.contactId, contactId) : undefined,
        dealId ? eq(tasks.dealId, dealId) : undefined,
      ),
    )
    .orderBy(...(status === "done" ? [desc(tasks.completedAt)] : [sql`${tasks.dueOn} asc nulls last`, desc(tasks.priority), asc(tasks.id)]))
    .limit(limit);
}
export type Task = Awaited<ReturnType<typeof findTasks>>[number];

export async function countOpenTasks(organizationId: string, assigneeUserId: string) {
  const [row] = await db
    .select({ total: count() })
    .from(tasks)
    .where(and(eq(tasks.organizationId, organizationId), eq(tasks.assigneeUserId, assigneeUserId), isNull(tasks.completedAt)));
  return row.total;
}

/** Returns nothing if this idempotency key was already used. */
export async function insertTask(organizationId: string, values: TaskValues) {
  const [row] = await db
    .insert(tasks)
    .values({ ...values, organizationId })
    .onConflictDoNothing({ target: [tasks.organizationId, tasks.idempotencyKey] })
    .returning(columns);
  return row;
}

export async function findTaskByKey(organizationId: string, key: string) {
  const [row] = await db.select(columns).from(tasks).where(and(eq(tasks.organizationId, organizationId), eq(tasks.idempotencyKey, key)));
  return row;
}

export async function lockTask(tx: Executor, organizationId: string, id: string) {
  const [row] = await tx.select(columns).from(tasks).where(byId(organizationId, id)).for("update");
  return row;
}

export async function updateTaskRow(tx: Executor, organizationId: string, id: string, values: Partial<TaskValues>) {
  const [row] = await tx.update(tasks).set({ ...values, updatedAt: new Date() }).where(byId(organizationId, id)).returning(columns);
  return row;
}

export async function deleteTaskRow(organizationId: string, id: string) {
  const rows = await db.delete(tasks).where(byId(organizationId, id)).returning({ id: tasks.id });
  return rows.length > 0;
}

/** Reads through the caller's transaction. Taking a second connection here could leave every request waiting for one. */
export async function findLinkedNames(tx: Executor, organizationId: string, task: { contactId: string | null; dealId: string | null }) {
  const [contact] = task.contactId
    ? await tx.select({ name: contacts.name }).from(contacts).where(and(eq(contacts.organizationId, organizationId), eq(contacts.id, task.contactId)))
    : [];
  const [deal] = task.dealId
    ? await tx.select({ name: deals.name }).from(deals).where(and(eq(deals.organizationId, organizationId), eq(deals.id, task.dealId)))
    : [];
  return { contact: contact?.name ?? "", deal: deal?.name ?? "" };
}
