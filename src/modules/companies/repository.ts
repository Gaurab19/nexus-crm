import "server-only";
import { and, asc, count, desc, eq, isNotNull, isNull, lt, or } from "drizzle-orm";
import { db, type Executor } from "@/db";
import { companies, contacts } from "@/db/schema";
import { contains, PAGE_SIZE } from "@/db/search";
import type { CompanyFilters, CreateCompanyInput, UpdateCompanyInput } from "./schemas";

const columns = {
  id: companies.id,
  name: companies.name,
  industry: companies.industry,
  website: companies.website,
  size: companies.size,
  address: companies.address,
  archivedAt: companies.archivedAt,
  createdAt: companies.createdAt,
};
const byId = (organizationId: string, id: string) =>
  and(eq(companies.organizationId, organizationId), eq(companies.id, id));

export async function findCompanies(organizationId: string, filters: CompanyFilters) {
  return db
    .select({
      ...columns,
      contactCount: count(contacts.id),
    })
    .from(companies)
    .leftJoin(
      contacts,
      and(
        eq(contacts.organizationId, companies.organizationId),
        eq(contacts.companyId, companies.id),
        isNull(contacts.archivedAt),
      ),
    )
    .where(
      and(
        eq(companies.organizationId, organizationId),
        filters.archived ? isNotNull(companies.archivedAt) : isNull(companies.archivedAt),
        filters.q ? or(contains(companies.name, filters.q), contains(companies.industry, filters.q)) : undefined,
        filters.cursor ? lt(companies.id, filters.cursor) : undefined,
      ),
    )
    .groupBy(companies.id)
    .orderBy(desc(companies.id))
    .limit(PAGE_SIZE + 1);
}

export async function findCompany(organizationId: string, id: string) {
  const [row] = await db.select(columns).from(companies).where(byId(organizationId, id));
  return row;
}

/** Returns nothing if this idempotency key was already used. */
export async function insertCompany(tx: Executor, organizationId: string, input: CreateCompanyInput, idempotencyKey?: string) {
  const [row] = await tx
    .insert(companies)
    .values({ ...input, organizationId, idempotencyKey })
    .onConflictDoNothing({ target: [companies.organizationId, companies.idempotencyKey] })
    .returning(columns);
  return row;
}

export async function findCompanyByKey(tx: Executor, organizationId: string, key: string) {
  const [row] = await tx
    .select(columns)
    .from(companies)
    .where(and(eq(companies.organizationId, organizationId), eq(companies.idempotencyKey, key)));
  return row;
}

export async function updateCompanyRow(tx: Executor, organizationId: string, id: string, values: UpdateCompanyInput & { archivedAt?: Date | null }) {
  const [row] = await tx.update(companies).set(values).where(byId(organizationId, id)).returning(columns);
  return row;
}

/** For select fields. Limited, so a huge workspace can't produce a huge page. */
export async function findCompanyOptions(organizationId: string) {
  return db
    .select({ id: companies.id, name: companies.name })
    .from(companies)
    .where(and(eq(companies.organizationId, organizationId), isNull(companies.archivedAt)))
    .orderBy(asc(companies.name), asc(companies.id))
    .limit(500);
}
