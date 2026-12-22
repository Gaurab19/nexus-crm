import "server-only";
import { db } from "@/db";
import { isForeignKeyViolation } from "@/db/errors";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { recordActivity } from "@/modules/activities/repository";
import { assertCan, type WorkspaceContext } from "@/modules/organizations/context";
import * as repository from "./repository";
import type { CreateTaskInput, TaskFilters, UpdateTaskInput } from "./schemas";

function explain(error: unknown): unknown {
  if (isForeignKeyViolation(error, "tasks_assignee_fk")) return new ValidationError({ assigneeUserId: ["Choose someone on your team."] });
  if (isForeignKeyViolation(error, "tasks_contact_fk")) return new ValidationError({ contactId: ["Choose a contact from the list."] });
  if (isForeignKeyViolation(error, "tasks_deal_fk")) return new ValidationError({ dealId: ["Choose a deal from the list."] });
  return error;
}

export async function listTasks(context: WorkspaceContext, filters: TaskFilters = {}) {
  assertCan(context, "records:read");
  return repository.findTasks(context.organization.id, filters);
}

export async function countMyOpenTasks(context: WorkspaceContext) {
  assertCan(context, "records:read");
  return repository.countOpenTasks(context.organization.id, context.userId);
}

export async function createTask(context: WorkspaceContext, input: CreateTaskInput, idempotencyKey?: string) {
  assertCan(context, "records:write");
  try {
    const task = await repository.insertTask(context.organization.id, { ...input, createdByUserId: context.userId, idempotencyKey });
    return task ?? (await repository.findTaskByKey(context.organization.id, idempotencyKey!));
  } catch (error) {
    throw explain(error);
  }
}

export async function updateTask(context: WorkspaceContext, id: string, { completed, ...input }: UpdateTaskInput) {
  assertCan(context, "records:write");
  const organizationId = context.organization.id;
  try {
    return await db.transaction(async (tx) => {
      const before = await repository.lockTask(tx, organizationId, id);
      if (!before) throw new NotFoundError();
      const finishes = completed === true && !before.completedAt;
      const task = await repository.updateTaskRow(tx, organizationId, id, {
        ...input,
        // Ticking a finished task again keeps the original time.
        ...(completed === undefined ? {} : { completedAt: completed ? (before.completedAt ?? new Date()) : null }),
      });
      const linked = await repository.findLinkedNames(tx, organizationId, task);
      if (finishes && task.contactId) {
        await recordActivity(tx, context, "task_completed", { contactId: task.contactId }, { subject: linked.contact, task: task.title });
      }
      if (finishes && task.dealId) {
        await recordActivity(tx, context, "task_completed", { dealId: task.dealId }, { subject: linked.deal, task: task.title });
      }
      return task;
    });
  } catch (error) {
    throw explain(error);
  }
}

export async function deleteTask(context: WorkspaceContext, id: string) {
  assertCan(context, "records:write");
  if (!(await repository.deleteTaskRow(context.organization.id, id))) throw new NotFoundError();
}
