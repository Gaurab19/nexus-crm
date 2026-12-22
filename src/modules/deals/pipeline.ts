import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db, type Transaction } from "@/db";
import { isForeignKeyViolation } from "@/db/errors";
import { pipelines, pipelineStages } from "@/db/schema";
import { ConflictError, ValidationError } from "@/lib/errors";
import { assertCan, type WorkspaceContext } from "@/modules/organizations/context";
import type { UpdateStagesInput } from "./schemas";

const DEFAULT_STAGES = [
  { name: "Qualified", kind: "open" },
  { name: "Meeting", kind: "open" },
  { name: "Proposal", kind: "open" },
  { name: "Negotiation", kind: "open" },
  { name: "Won", kind: "won" },
  { name: "Lost", kind: "lost" },
] as const;

/** Part of creating a workspace. Takes a transaction so that the two can't be separated. */
export async function createDefaultPipeline(tx: Transaction, organizationId: string) {
  const [pipeline] = await tx.insert(pipelines).values({ organizationId, name: "Sales" }).returning({ id: pipelines.id });
  await tx
    .insert(pipelineStages)
    .values(DEFAULT_STAGES.map((stage, position) => ({ ...stage, position, organizationId, pipelineId: pipeline.id })));
}

/** Won and Lost can't be edited: the dashboard and the closing rules depend on them. */
export async function updateStages(context: WorkspaceContext, { stages }: UpdateStagesInput) {
  assertCan(context, "pipeline:manage");
  const organizationId = context.organization.id;
  const ofWorkspace = eq(pipelineStages.organizationId, organizationId);
  try {
    await db.transaction(async (tx) => {
      const [pipeline] = await tx.select({ id: pipelines.id }).from(pipelines).where(eq(pipelines.organizationId, organizationId)).for("update");
      const current = await tx.select().from(pipelineStages).where(ofWorkspace).orderBy(asc(pipelineStages.position));
      const open = current.filter(({ kind }) => kind === "open");
      const keep = new Set(stages.flatMap(({ id }) => id ?? []));
      if ([...keep].some((id) => !open.some((stage) => stage.id === id))) {
        throw new ValidationError({ stages: ["The stages changed since you opened this page. Reload and try again."] });
      }

      for (const stage of open.filter(({ id }) => !keep.has(id))) {
        await tx.delete(pipelineStages).where(and(ofWorkspace, eq(pipelineStages.id, stage.id)));
      }
      // Positions are unique, so move everything out of the way before giving out the new ones.
      await tx.update(pipelineStages).set({ position: sql`${pipelineStages.position} + 1000` }).where(ofWorkspace);
      const closed = current.filter(({ kind }) => kind !== "open");
      for (const [position, { id, name }] of [...stages, ...closed].entries()) {
        if (id) await tx.update(pipelineStages).set({ name, position }).where(and(ofWorkspace, eq(pipelineStages.id, id)));
        else await tx.insert(pipelineStages).values({ organizationId, pipelineId: pipeline.id, name, kind: "open", position });
      }
    });
  } catch (error) {
    // The database refuses to delete a stage that deals point to.
    if (isForeignKeyViolation(error, "deals_stage_fk")) {
      throw new ConflictError("A stage you removed still holds deals, possibly archived ones. Move them first.");
    }
    throw error;
  }
}
