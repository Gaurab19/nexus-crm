import "server-only";
import { createHash } from "node:crypto";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { isUniqueViolation } from "@/db/errors";
import { companies, contacts } from "@/db/schema";
import { parseCsv } from "@/lib/csv";
import { ConflictError, ValidationError } from "@/lib/errors";
import { recordActivity } from "@/modules/activities/repository";
import { insertCompany } from "@/modules/companies/repository";
import { insertContact, replaceTags } from "@/modules/contacts/repository";
import { createContactSchema, type CreateContactInput } from "@/modules/contacts/schemas";
import { assertCan, type WorkspaceContext } from "@/modules/organizations/context";
import { MAX_ROWS, type ImportInput, type ImportResult } from "./schemas";

const COLUMNS: Record<string, string> = {
  name: "name", "full name": "name",
  email: "email", "email address": "email",
  phone: "phone", "phone number": "phone", mobile: "phone",
  "job title": "jobTitle", title: "jobTitle",
  company: "company", "company name": "company",
  "lead source": "leadSource", source: "leadSource",
  tags: "tags",
};
const MAX_PROBLEMS = 50;
type Row = { number: number; company: string | null; contact: CreateContactInput };

/** The same file sent twice produces the same keys, so the second time finds every contact already there. */
function keyFor(importId: string, row: number) {
  const hex = createHash("sha256").update(`${importId}:${row}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function readRows(csv: string) {
  const [header, ...lines] = parseCsv(csv);
  const fields = (header ?? []).map((title) => COLUMNS[title.trim().toLowerCase()]);
  if (!fields.includes("name")) throw new ValidationError({ csv: ['The first line needs column titles, including "Name".'] });
  if (!lines.length) throw new ValidationError({ csv: ["This file has titles but no contacts."] });
  if (lines.length > MAX_ROWS) throw new ValidationError({ csv: [`This file has ${lines.length} contacts. Import up to ${MAX_ROWS} at a time.`] });

  const rows: Row[] = [];
  const problems: ImportResult["problems"] = [];
  for (const [index, line] of lines.entries()) {
    const number = index + 2; // As numbered in a spreadsheet: the titles are row 1.
    // Our own export marks formulas with an apostrophe. Take it off again.
    const values = Object.fromEntries(fields.flatMap((field, i) => (field ? [[field, (line[i] ?? "").trim().replace(/^'(?=[=+\-@])/, "")]] : [])));
    const { company = "", leadSource = "", ...rest } = values;
    const result = createContactSchema.safeParse({ ...rest, leadSource: leadSource.toLowerCase() });
    if (company.length > 120) problems.push({ row: number, message: "Use 120 characters or fewer for the company." });
    else if (result.success) rows.push({ number, company: company || null, contact: result.data });
    else problems.push({ row: number, message: Object.values(z.flattenError(result.error).fieldErrors).flat().join(" ") });
  }
  return { rows, problems };
}

/** Adds every valid row and reports the rest. All or nothing: a failure halfway saves no contacts at all. */
export async function importContacts(context: WorkspaceContext, { csv, importId, dryRun }: ImportInput): Promise<ImportResult> {
  assertCan(context, "records:write");
  const organizationId = context.organization.id;
  const { rows, problems } = readRows(csv);

  try {
    return await db.transaction(async (tx) => {
      const emails = rows.flatMap(({ contact }) => contact.email?.toLowerCase() ?? []);
      const taken = emails.length
        ? await tx
            .select({ email: sql<string>`lower(${contacts.email})` })
            .from(contacts)
            .where(and(eq(contacts.organizationId, organizationId), isNull(contacts.archivedAt), inArray(sql`lower(${contacts.email})`, emails)))
        : [];
      const seen = new Set(taken.map(({ email }) => email));
      const fresh = rows.filter(({ contact: { email } }) => {
        if (!email) return true;
        if (seen.has(email.toLowerCase())) return false;
        seen.add(email.toLowerCase());
        return true;
      });

      // "Everest Foods" and "everest foods" are one company. The first spelling in the file is kept.
      const wanted = new Map<string, string>();
      for (const { company } of fresh) if (company && !wanted.has(company.toLowerCase())) wanted.set(company.toLowerCase(), company);
      const known = wanted.size
        ? await tx
            .select({ id: companies.id, name: sql<string>`lower(${companies.name})` })
            .from(companies)
            .where(and(eq(companies.organizationId, organizationId), isNull(companies.archivedAt), inArray(sql`lower(${companies.name})`, [...wanted.keys()])))
        : [];
      const companyIds = new Map(known.map(({ id, name }) => [name, id]));
      const missing = [...wanted].filter(([name]) => !companyIds.has(name));
      const result = { duplicates: rows.length - fresh.length, newCompanies: missing.length, problems: problems.slice(0, MAX_PROBLEMS) };
      if (dryRun) return { ...result, added: fresh.length };

      for (const [key, name] of missing) {
        const company = await insertCompany(tx, organizationId, { name });
        companyIds.set(key, company.id);
        await recordActivity(tx, context, "created", { companyId: company.id }, { subject: name });
      }
      let added = 0;
      for (const { number, company, contact: { tags = [], ...input } } of fresh) {
        const contact = await insertContact(tx, organizationId, { ...input, companyId: company && companyIds.get(company.toLowerCase()) }, keyFor(importId, number));
        if (!contact) continue; // Added by an earlier attempt.
        added++;
        await replaceTags(tx, organizationId, contact.id, tags);
        await recordActivity(tx, context, "created", { contactId: contact.id }, { subject: contact.name });
      }
      return { ...result, added, duplicates: rows.length - added };
    });
  } catch (error) {
    if (isUniqueViolation(error, "contacts_email_unique")) {
      throw new ConflictError("Someone added one of these contacts at the same moment. Nothing was imported, so try again.");
    }
    throw error;
  }
}
