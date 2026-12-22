import "server-only";
import { db } from "@/db";
import { isUniqueViolation } from "@/db/errors";
import { ConflictError } from "@/lib/errors";
import { createDefaultPipeline } from "@/modules/deals/pipeline";
import { assertCan, type WorkspaceContext } from "./context";
import * as repository from "./repository";
import type { CreateOrganizationInput, UpdateOrganizationInput } from "./schemas";

export async function createOrganization(userId: string, input: CreateOrganizationInput) {
  try {
    // All or nothing. A workspace without an owner or a pipeline would be broken from the start.
    return await db.transaction(async (tx) => {
      const organization = await repository.insertOrganization(tx, input);
      await repository.insertMember(tx, { organizationId: organization.id, userId, role: "owner" });
      await createDefaultPipeline(tx, organization.id);
      return organization;
    });
  } catch (error) {
    // Checking first whether the slug is free would leave a gap in which someone else could take it.
    // The unique constraint has no gap, so insert and translate the failure.
    if (isUniqueViolation(error, "organizations_slug_unique")) {
      const message = "This workspace URL is already taken.";
      throw new ConflictError(message, { slug: [message] });
    }
    throw error;
  }
}

export function listOrganizations(userId: string) {
  return repository.findOrganizationsForUser(userId);
}

export async function updateOrganization(context: WorkspaceContext, input: UpdateOrganizationInput) {
  assertCan(context, "organization:update");
  return repository.updateOrganizationRow(context.organization.id, input);
}

export async function listMembers(context: WorkspaceContext) {
  assertCan(context, "members:read");
  return repository.findMembers(context.organization.id);
}
