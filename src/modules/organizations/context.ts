import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import type { Currency } from "@/lib/money";
import { requireApiUser, requireUser } from "@/modules/auth/session";
import { can, type Permission, type Role } from "./permissions";
import { findMembership } from "./repository";

/**
 * Proof that a user belongs to a workspace, and in which role.
 *
 * Services take this instead of a bare organization ID. An ID can come from a URL; a context can only come from
 * the membership check below.
 */
export type WorkspaceContext = {
  readonly userId: string;
  readonly organization: { id: string; name: string; slug: string; currency: Currency; createdAt: Date };
  readonly role: Role;
};

/** Every service function calls this first. */
export function assertCan(context: WorkspaceContext, permission: Permission) {
  if (!can(context.role, permission)) throw new ForbiddenError();
}

export async function resolveWorkspace(userId: string, slug: string): Promise<WorkspaceContext> {
  const membership = await findMembership(userId, slug);
  if (!membership) throw new NotFoundError();
  return { userId, ...membership };
}

/** For pages and layouts. */
export const requireWorkspace = cache(async (slug: string): Promise<WorkspaceContext> => {
  const user = await requireUser(`/w/${slug}`);
  try {
    return await resolveWorkspace(user.id, slug);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
});

/** For route handlers. */
export async function requireApiWorkspace(request: Request, slug: string): Promise<WorkspaceContext> {
  const user = await requireApiUser(request);
  return resolveWorkspace(user.id, slug);
}
