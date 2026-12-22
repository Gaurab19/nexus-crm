import "server-only";
import { db } from "@/db";
import { isForeignKeyViolation } from "@/db/errors";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { recordActivity } from "@/modules/activities/repository";
import { assertCan, type WorkspaceContext } from "@/modules/organizations/context";
import * as repository from "./repository";
import { decideMove } from "./rules";
import type { CreateDealInput, MoveDealInput, UpdateDealInput } from "./schemas";

export const CLOSED_DAYS_ON_BOARD = 30;

function explain(error: unknown): unknown {
  if (isForeignKeyViolation(error, "deals_contact_fk")) {
    return new ValidationError({ contactId: ["Choose a contact from the list."] });
  }
  if (isForeignKeyViolation(error, "deals_company_fk")) {
    return new ValidationError({ companyId: ["Choose a company from the list."] });
  }
  if (isForeignKeyViolation(error, "deals_owner_fk")) {
    return new ValidationError({ ownerUserId: ["Choose someone on your team."] });
  }
  return error;
}

export async function getBoard(context: WorkspaceContext) {
  assertCan(context, "records:read");
  const closedSince = new Date(Date.now() - CLOSED_DAYS_ON_BOARD * 24 * 60 * 60 * 1000);
  const [stages, deals] = await Promise.all([
    repository.findStages(db, context.organization.id),
    repository.findBoardDeals(context.organization.id, closedSince),
  ]);
  return { stages, deals };
}

export async function listArchivedDeals(context: WorkspaceContext) {
  assertCan(context, "records:read");
  return repository.findArchivedDeals(context.organization.id);
}

export async function listRelatedDeals(context: WorkspaceContext, by: { contactId: string } | { companyId: string }) {
  assertCan(context, "records:read");
  return repository.findRelatedDeals(context.organization.id, by);
}

export async function getDeal(context: WorkspaceContext, id: string) {
  assertCan(context, "records:read");
  const deal = await repository.findDeal(context.organization.id, id);
  if (!deal) throw new NotFoundError();
  return deal;
}

export async function createDeal(context: WorkspaceContext, input: CreateDealInput, idempotencyKey?: string) {
  assertCan(context, "records:write");
  const organizationId = context.organization.id;
  const { value, ...rest } = input;
  try {
    return await db.transaction(async (tx) => {
      const [firstStage] = await repository.findStages(tx, organizationId);
      const deal = await repository.insertDeal(tx, organizationId, {
        ...rest,
        valueMinor: value,
        stageId: firstStage.id,
        idempotencyKey,
      });
      if (!deal) return repository.findDealByKey(tx, organizationId, idempotencyKey!);
      await recordActivity(tx, context, "created", { dealId: deal.id }, { subject: deal.name });
      return deal;
    });
  } catch (error) {
    throw explain(error);
  }
}

export async function updateDeal(context: WorkspaceContext, id: string, input: UpdateDealInput) {
  assertCan(context, "records:write");
  const { value, ...rest } = input;
  try {
    return await db.transaction(async (tx) => {
      const deal = await repository.updateDealRow(tx, context.organization.id, id, { ...rest, valueMinor: value });
      if (!deal) throw new NotFoundError();
      await recordActivity(tx, context, "updated", { dealId: id }, { subject: deal.name });
      return deal;
    });
  } catch (error) {
    throw explain(error);
  }
}

export async function setDealArchived(context: WorkspaceContext, id: string, archived: boolean) {
  assertCan(context, "records:archive");
  return db.transaction(async (tx) => {
    const deal = await repository.updateDealRow(tx, context.organization.id, id, {
      archivedAt: archived ? new Date() : null,
    });
    if (!deal) throw new NotFoundError();
    await recordActivity(tx, context, archived ? "archived" : "restored", { dealId: id }, { subject: deal.name });
    return deal;
  });
}

export async function moveDeal(context: WorkspaceContext, id: string, input: MoveDealInput) {
  assertCan(context, "records:write");
  const organizationId = context.organization.id;
  return db.transaction(async (tx) => {
    // Without the lock, two people could both read "Proposal", both pass the checks and both write.
    const deal = await repository.lockDeal(tx, organizationId, id);
    if (!deal) throw new NotFoundError();
    if (deal.stageId === input.toStageId) return deal; // Already there, for example after a repeated request.
    if (deal.archivedAt) throw new ConflictError("This deal is archived. Restore it before moving it.");

    const stages = await repository.findStages(tx, organizationId);
    const from = stages.find((stage) => stage.id === deal.stageId)!;
    const to = stages.find((stage) => stage.id === input.toStageId);
    if (!to) throw new ValidationError({ toStageId: ["Choose a stage from this pipeline."] });

    const decision = decideMove(from, to);
    if (!decision.allowed) throw new ConflictError(decision.reason);
    if (deal.stageId !== input.fromStageId) {
      throw new ConflictError(`Someone else moved this deal to ${from.name}. The board has been updated.`);
    }

    const moved = await repository.updateDealRow(tx, organizationId, id, {
      stageId: to.id,
      closedAt: decision.closes ? new Date() : null,
      lostReason: to.kind === "lost" ? input.lostReason : null,
    });
    await recordActivity(tx, context, "stage_changed", { dealId: id }, { subject: deal.name, from: from.name, to: to.name });
    return moved;
  });
}

/** Sends a won or lost deal back to the first stage. */
export async function reopenDeal(context: WorkspaceContext, id: string) {
  assertCan(context, "records:write");
  const organizationId = context.organization.id;
  return db.transaction(async (tx) => {
    const deal = await repository.lockDeal(tx, organizationId, id);
    if (!deal) throw new NotFoundError();
    if (deal.archivedAt) throw new ConflictError("This deal is archived. Restore it before reopening it.");
    const stages = await repository.findStages(tx, organizationId);
    const from = stages.find((stage) => stage.id === deal.stageId)!;
    if (from.kind === "open") return deal;
    const to = stages.find((stage) => stage.kind === "open")!;
    const reopened = await repository.updateDealRow(tx, organizationId, id, { stageId: to.id, closedAt: null, lostReason: null });
    await recordActivity(tx, context, "reopened", { dealId: id }, { subject: deal.name, from: from.name, to: to.name });
    return reopened;
  });
}

export async function listStages(context: WorkspaceContext) {
  assertCan(context, "records:read");
  return repository.findStages(db, context.organization.id);
}
