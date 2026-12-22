import "server-only";
import { and, asc, desc, eq, gte, isNotNull, isNull, or } from "drizzle-orm";
import { db, type Executor } from "@/db";
import { companies, contacts, deals, pipelineStages, users } from "@/db/schema";

const columns = {
  id: deals.id,
  name: deals.name,
  valueMinor: deals.valueMinor,
  currency: deals.currency,
  stageId: deals.stageId,
  contactId: deals.contactId,
  companyId: deals.companyId,
  ownerUserId: deals.ownerUserId,
  expectedCloseOn: deals.expectedCloseOn,
  closedAt: deals.closedAt,
  lostReason: deals.lostReason,
  archivedAt: deals.archivedAt,
  createdAt: deals.createdAt,
};
const byId = (organizationId: string, id: string) => and(eq(deals.organizationId, organizationId), eq(deals.id, id));

function selectDeals() {
  return db
    .select({
      ...columns,
      stageName: pipelineStages.name,
      stageKind: pipelineStages.kind,
      contactName: contacts.name,
      companyName: companies.name,
      ownerName: users.name,
    })
    .from(deals)
    .innerJoin(pipelineStages, and(eq(pipelineStages.organizationId, deals.organizationId), eq(pipelineStages.id, deals.stageId)))
    .leftJoin(contacts, and(eq(contacts.organizationId, deals.organizationId), eq(contacts.id, deals.contactId)))
    .leftJoin(companies, and(eq(companies.organizationId, deals.organizationId), eq(companies.id, deals.companyId)))
    .leftJoin(users, eq(users.id, deals.ownerUserId));
}

export async function findStages(executor: Executor, organizationId: string) {
  return executor
    .select({ id: pipelineStages.id, name: pipelineStages.name, kind: pipelineStages.kind })
    .from(pipelineStages)
    .where(eq(pipelineStages.organizationId, organizationId))
    .orderBy(asc(pipelineStages.position));
}

/** Every open deal, plus the ones closed since `closedSince`. Otherwise the last two columns would only ever grow. */
export async function findBoardDeals(organizationId: string, closedSince: Date) {
  return selectDeals()
    .where(
      and(
        eq(deals.organizationId, organizationId),
        isNull(deals.archivedAt),
        or(isNull(deals.closedAt), gte(deals.closedAt, closedSince)),
      ),
    )
    .orderBy(desc(deals.id))
    .limit(500);
}

export async function findArchivedDeals(organizationId: string) {
  return selectDeals()
    .where(and(eq(deals.organizationId, organizationId), isNotNull(deals.archivedAt)))
    .orderBy(desc(deals.archivedAt))
    .limit(100);
}

export async function findRelatedDeals(organizationId: string, by: { contactId: string } | { companyId: string }) {
  return selectDeals()
    .where(
      and(
        eq(deals.organizationId, organizationId),
        isNull(deals.archivedAt),
        "contactId" in by ? eq(deals.contactId, by.contactId) : eq(deals.companyId, by.companyId),
      ),
    )
    .orderBy(desc(deals.id))
    .limit(50);
}

export async function findDeal(organizationId: string, id: string) {
  const [row] = await selectDeals().where(byId(organizationId, id));
  return row;
}

/**
 * Makes other moves of this deal wait until our transaction ends.
 *
 * Deliberately doesn't join the stage. After waiting, PostgreSQL re-checks the join against the row's new stage_id but
 * the old stage row, finds no match, and returns nothing, as if the deal didn't exist.
 */
export async function lockDeal(tx: Executor, organizationId: string, id: string) {
  const [row] = await tx.select(columns).from(deals).where(byId(organizationId, id)).for("update");
  return row;
}

type DealValues = Omit<typeof deals.$inferInsert, "id" | "organizationId">;

/** Returns nothing if this idempotency key was already used. */
export async function insertDeal(tx: Executor, organizationId: string, values: DealValues) {
  const [row] = await tx
    .insert(deals)
    .values({ ...values, organizationId })
    .onConflictDoNothing({ target: [deals.organizationId, deals.idempotencyKey] })
    .returning(columns);
  return row;
}

export async function findDealByKey(tx: Executor, organizationId: string, key: string) {
  const [row] = await tx
    .select(columns)
    .from(deals)
    .where(and(eq(deals.organizationId, organizationId), eq(deals.idempotencyKey, key)));
  return row;
}

export async function updateDealRow(tx: Executor, organizationId: string, id: string, values: Partial<DealValues>) {
  const [row] = await tx.update(deals).set(values).where(byId(organizationId, id)).returning(columns);
  return row;
}
