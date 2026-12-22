import "server-only";
import { assertCan, type WorkspaceContext } from "@/modules/organizations/context";
import { findActivities } from "./repository";

export async function listActivities(
  context: WorkspaceContext,
  subject: Partial<Record<"companyId" | "contactId" | "dealId", string>> = {},
  limit = 20,
) {
  assertCan(context, "records:read");
  return findActivities(context.organization.id, subject, limit);
}
