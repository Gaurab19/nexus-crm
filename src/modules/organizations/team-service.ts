import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db, type Transaction } from "@/db";
import { env } from "@/lib/env";
import { emailEnabled, sendEmail } from "@/lib/email/send";
import { invitationEmail } from "@/lib/email/templates";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "@/lib/errors";
import type { CurrentUser } from "@/modules/auth/session";
import { assertCan, type WorkspaceContext } from "./context";
import { canManageMember, type Role } from "./permissions";
import type { CreateInvitationInput } from "./schemas";
import * as repository from "./team-repository";

const INVITATION_DAYS = 7;
const MAX_PENDING = 50;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function listInvitations(context: WorkspaceContext) {
  assertCan(context, "members:manage");
  return repository.findPendingInvitations(context.organization.id);
}

/** Inviting the same address again replaces the earlier invitation and sends a new link. */
export async function inviteMember(context: WorkspaceContext, inviter: CurrentUser, input: CreateInvitationInput) {
  assertCan(context, "members:manage");
  if (!canManageMember(context.role, input.role)) throw new ForbiddenError();
  const organizationId = context.organization.id;

  if (await repository.isEmailMember(organizationId, input.email)) {
    const message = "This person is already on your team.";
    throw new ConflictError(message, { email: [message] });
  }
  const pending = await repository.findPendingInvitations(organizationId);
  const existing = pending.find(({ email }) => email === input.email);
  if (existing && !canManageMember(context.role, existing.role)) throw new ForbiddenError();
  if (!existing && pending.length >= MAX_PENDING) {
    throw new ConflictError(`You have ${MAX_PENDING} open invitations. Cancel some before sending more.`);
  }

  if (!emailEnabled) throw new ConflictError("This site isn't set up to send email yet, so it can't send invitations.");

  const token = randomBytes(32).toString("base64url");
  const invitation = await repository.replaceInvitation({
    ...input,
    organizationId,
    invitedByUserId: context.userId,
    tokenHash: hash(token),
    expiresAt: new Date(Date.now() + INVITATION_DAYS * 24 * 60 * 60 * 1000),
  });
  try {
    await sendEmail(invitationEmail(input.email, `${env.BETTER_AUTH_URL}/invite/${token}`, inviter.name, context.organization.name));
  } catch (error) {
    console.error("Couldn't send an invitation", error instanceof Error ? error.message : error);
    throw new AppError(502, "email_failed", "The invitation was saved, but the email couldn't be sent. Send it again in a moment.");
  }
  return invitation;
}

export async function cancelInvitation(context: WorkspaceContext, id: string) {
  assertCan(context, "members:manage");
  const invitation = await repository.findInvitation(context.organization.id, id);
  if (!invitation) throw new NotFoundError();
  if (!canManageMember(context.role, invitation.role)) throw new ForbiddenError();
  await repository.deleteInvitation(db, context.organization.id, id);
}

export function getInvitation(token: string) {
  return repository.findUsableInvitation(hash(token));
}

export async function acceptInvitation(user: CurrentUser, token: string) {
  return db.transaction(async (tx) => {
    const invitation = await repository.consumeInvitation(tx, hash(token), user.email.toLowerCase());
    // One answer for wrong, used, expired and someone else's, so that nothing can be learned by guessing.
    if (!invitation) throw new NotFoundError();
    await repository.joinOrganization(tx, invitation.organizationId, user.id, invitation.role);
    return { slug: invitation.slug };
  });
}

/**
 * Loads both roles after taking the lock. The role in `context` was read before it, and may be out of date: the actor
 * could have been removed while waiting.
 */
async function lockAndLoad(tx: Transaction, context: WorkspaceContext, targetId: string) {
  const organizationId = context.organization.id;
  await repository.lockTeam(tx, organizationId);
  const [actor, target] = [
    await repository.findRole(tx, organizationId, context.userId),
    await repository.findRole(tx, organizationId, targetId),
  ];
  if (!actor || !target) throw new NotFoundError();
  return { actor, target };
}

async function assertNotLastOwner(tx: Transaction, organizationId: string, target: Role) {
  if (target === "owner" && (await repository.countOwners(tx, organizationId)) === 1) {
    throw new ConflictError("A workspace needs at least one owner. Make someone else an owner first.");
  }
}

export async function changeMemberRole(context: WorkspaceContext, targetId: string, role: Role) {
  await db.transaction(async (tx) => {
    const { actor, target } = await lockAndLoad(tx, context, targetId);
    if (!canManageMember(actor, target, role)) throw new ForbiddenError();
    if (target === role) return;
    await assertNotLastOwner(tx, context.organization.id, target);
    await repository.updateRole(tx, context.organization.id, targetId, role);
  });
}

/** Also how someone leaves: anyone may remove themselves. Their deals and tasks stay, without an owner. */
export async function removeMember(context: WorkspaceContext, targetId: string) {
  await db.transaction(async (tx) => {
    const { actor, target } = await lockAndLoad(tx, context, targetId);
    if (targetId !== context.userId && !canManageMember(actor, target)) throw new ForbiddenError();
    await assertNotLastOwner(tx, context.organization.id, target);
    await repository.deleteMember(tx, context.organization.id, targetId);
  });
}
