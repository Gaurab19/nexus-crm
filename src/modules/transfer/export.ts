import "server-only";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { companies, contacts, deals, pipelineStages, users } from "@/db/schema";
import { toCsv } from "@/lib/csv";
import { moneyInput } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { findTagsByContact } from "@/modules/contacts/repository";
import { assertCan, type WorkspaceContext } from "@/modules/organizations/context";
import type { ExportType } from "./schemas";

const LIMIT = 10_000;
const day = (value: Date | null) => value?.toISOString().slice(0, 10) ?? null;

export async function exportCsv(context: WorkspaceContext, type: ExportType): Promise<string> {
  assertCan(context, "records:export");
  const organizationId = context.organization.id;

  if (type === "contacts") {
    const rows = await db
      .select({ contact: contacts, company: companies.name })
      .from(contacts)
      .leftJoin(companies, and(eq(companies.organizationId, contacts.organizationId), eq(companies.id, contacts.companyId)))
      .where(and(eq(contacts.organizationId, organizationId), isNull(contacts.archivedAt)))
      .orderBy(desc(contacts.id))
      .limit(LIMIT);
    const tags = await findTagsByContact(organizationId, rows.map(({ contact }) => contact.id));
    // The same column names that importing understands.
    return toCsv(
      ["Name", "Email", "Phone", "Job title", "Company", "Lead source", "Tags", "Added"],
      rows.map(({ contact: c, company }) => [c.name, c.email, c.phone && formatPhone(c.phone), c.jobTitle, company, c.leadSource, (tags.get(c.id) ?? []).join(", "), day(c.createdAt)]),
    );
  }
  if (type === "companies") {
    const rows = await db
      .select()
      .from(companies)
      .where(and(eq(companies.organizationId, organizationId), isNull(companies.archivedAt)))
      .orderBy(desc(companies.id))
      .limit(LIMIT);
    return toCsv(
      ["Name", "Industry", "Website", "Employees", "Address", "Added"],
      rows.map((c) => [c.name, c.industry, c.website, c.size, c.address, day(c.createdAt)]),
    );
  }
  const rows = await db
    .select({ deal: deals, stage: pipelineStages.name, company: companies.name, contact: contacts.name, owner: users.name })
    .from(deals)
    .innerJoin(pipelineStages, and(eq(pipelineStages.organizationId, deals.organizationId), eq(pipelineStages.id, deals.stageId)))
    .leftJoin(companies, and(eq(companies.organizationId, deals.organizationId), eq(companies.id, deals.companyId)))
    .leftJoin(contacts, and(eq(contacts.organizationId, deals.organizationId), eq(contacts.id, deals.contactId)))
    .leftJoin(users, eq(users.id, deals.ownerUserId))
    .where(and(eq(deals.organizationId, organizationId), isNull(deals.archivedAt)))
    .orderBy(desc(deals.id))
    .limit(LIMIT);
  return toCsv(
    ["Name", "Value", "Currency", "Stage", "Company", "Contact", "Owner", "Expected to close", "Closed", "Lost reason", "Added"],
    rows.map(({ deal: d, stage, company, contact, owner }) => [d.name, moneyInput(d.valueMinor), d.currency, stage, company, contact, owner, d.expectedCloseOn, day(d.closedAt), d.lostReason, day(d.createdAt)]),
  );
}
