import "server-only";
import { and, asc, count, eq, gte, isNull, sql, sum } from "drizzle-orm";
import { db } from "@/db";
import { companies, contacts, deals, pipelineStages } from "@/db/schema";
import { assertCan, type WorkspaceContext } from "@/modules/organizations/context";

/** Read-only summary across modules, which is why it queries their tables directly. */
export async function getDashboard(context: WorkspaceContext) {
  assertCan(context, "records:read");
  const organizationId = context.organization.id;
  const startOfMonth = sql`date_trunc('month', now(), 'UTC')`;

  const [[contactRow], [companyRow], stages, won] = await Promise.all([
    db.select({ total: count() }).from(contacts).where(and(eq(contacts.organizationId, organizationId), isNull(contacts.archivedAt))),
    db.select({ total: count() }).from(companies).where(and(eq(companies.organizationId, organizationId), isNull(companies.archivedAt))),
    // Left join, so that stages without deals still appear.
    db
      .select({
        id: pipelineStages.id,
        name: pipelineStages.name,
        currency: deals.currency,
        deals: count(deals.id),
        minor: sum(deals.valueMinor).mapWith(Number),
      })
      .from(pipelineStages)
      .leftJoin(deals, and(eq(deals.organizationId, pipelineStages.organizationId), eq(deals.stageId, pipelineStages.id), isNull(deals.archivedAt)))
      .where(and(eq(pipelineStages.organizationId, organizationId), eq(pipelineStages.kind, "open")))
      .groupBy(pipelineStages.id, deals.currency)
      .orderBy(asc(pipelineStages.position)),
    db
      .select({ currency: deals.currency, deals: count(), minor: sum(deals.valueMinor).mapWith(Number) })
      .from(deals)
      .innerJoin(pipelineStages, and(eq(pipelineStages.organizationId, deals.organizationId), eq(pipelineStages.id, deals.stageId)))
      .where(and(eq(deals.organizationId, organizationId), eq(pipelineStages.kind, "won"), isNull(deals.archivedAt), gte(deals.closedAt, startOfMonth)))
      .groupBy(deals.currency),
  ]);
  return { contacts: contactRow.total, companies: companyRow.total, stages, won };
}
