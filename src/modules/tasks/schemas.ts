import { z } from "zod";
import { hasChanges, optionalDate, optionalFilter, optionalId, requiredText } from "@/lib/validation";

export const PRIORITIES = ["high", "normal", "low"] as const;

export const createTaskSchema = z.object({
  title: requiredText(200, "Say what needs doing."),
  dueOn: optionalDate,
  priority: z.enum(PRIORITIES, "Choose a priority.").default("normal"),
  assigneeUserId: optionalId("Choose someone on your team."),
  contactId: optionalId("Choose a contact from the list."),
  dealId: optionalId("Choose a deal from the list."),
});
export const updateTaskSchema = z
  .object({
    ...createTaskSchema.shape,
    title: createTaskSchema.shape.title.optional(),
    // Without this, the default above would reset the priority on every edit.
    priority: z.enum(PRIORITIES).optional(),
    completed: z.boolean().optional(),
  })
  .refine(hasChanges, "Send at least one field.");
export const taskListSchema = z.object({
  who: optionalFilter(["me", "everyone"]),
  status: optionalFilter(["open", "done"]),
});

export type CreateTaskInput = z.output<typeof createTaskSchema>;
export type UpdateTaskInput = z.output<typeof updateTaskSchema>;
export type TaskFilters = {
  status?: "open" | "done";
  assigneeUserId?: string;
  contactId?: string;
  dealId?: string;
  limit?: number;
};
