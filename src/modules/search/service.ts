import "server-only";
import { and, desc, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { companies, contacts, deals } from "@/db/schema";
import { contains, containsPhone } from "@/db/search";
import { assertCan, type WorkspaceContext } from "@/modules/organizations/context";

export const searchSchema = z.object({ q: z.string().trim().min(2, "Type at least 2 characters.").max(100) });
const LIMIT = 5;

export async function search(context: WorkspaceContext, q: string) {
  assertCan(context, "records:read");
  const organizationId = context.organization.id;
  const [foundContacts, foundCompanies, foundDeals] = await Promise.all([
    db
      .select({ id: contacts.id, name: contacts.name, detail: contacts.email })
      .from(contacts)
      .where(and(eq(contacts.organizationId, organizationId), isNull(contacts.archivedAt), or(contains(contacts.name, q), contains(contacts.email, q), containsPhone(contacts.phone, q))))
      .orderBy(desc(contacts.id))
      .limit(LIMIT),
    db
      .select({ id: companies.id, name: companies.name, detail: companies.industry })
      .from(companies)
      .where(and(eq(companies.organizationId, organizationId), isNull(companies.archivedAt), contains(companies.name, q)))
      .orderBy(desc(companies.id))
      .limit(LIMIT),
    db
      .select({ id: deals.id, name: deals.name, detail: companies.name })
      .from(deals)
      .leftJoin(companies, and(eq(companies.organizationId, deals.organizationId), eq(companies.id, deals.companyId)))
      .where(and(eq(deals.organizationId, organizationId), isNull(deals.archivedAt), contains(deals.name, q)))
      .orderBy(desc(deals.id))
      .limit(LIMIT),
  ]);
  return { contacts: foundContacts, companies: foundCompanies, deals: foundDeals };
}
export type SearchResults = Awaited<ReturnType<typeof search>>;
