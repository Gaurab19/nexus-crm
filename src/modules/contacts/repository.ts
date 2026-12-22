import "server-only";
import { and, asc, desc, eq, exists, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { db, type Executor } from "@/db";
import { companies, contacts, contactTags, notes, tags, users } from "@/db/schema";
import { contains, containsPhone, PAGE_SIZE } from "@/db/search";
import type { ContactFilters, CreateContactInput, NoteKind, UpdateContactInput } from "./schemas";

const columns = {
  id: contacts.id,
  name: contacts.name,
  email: contacts.email,
  phone: contacts.phone,
  jobTitle: contacts.jobTitle,
  leadSource: contacts.leadSource,
  companyId: contacts.companyId,
  archivedAt: contacts.archivedAt,
  createdAt: contacts.createdAt,
};
const withCompany = { ...columns, companyName: companies.name };
const companyJoin = and(eq(companies.organizationId, contacts.organizationId), eq(companies.id, contacts.companyId));
const byId = (organizationId: string, id: string) =>
  and(eq(contacts.organizationId, organizationId), eq(contacts.id, id));

export async function findContacts(organizationId: string, filters: ContactFilters) {
  return db
    .select(withCompany)
    .from(contacts)
    .leftJoin(companies, companyJoin)
    .where(
      and(
        eq(contacts.organizationId, organizationId),
        filters.archived ? isNotNull(contacts.archivedAt) : isNull(contacts.archivedAt),
        filters.q
          ? or(contains(contacts.name, filters.q), contains(contacts.email, filters.q), contains(companies.name, filters.q), containsPhone(contacts.phone, filters.q))
          : undefined,
        filters.source ? eq(contacts.leadSource, filters.source) : undefined,
        filters.tag
          ? exists(
              db
                .select({ found: sql`1` })
                .from(contactTags)
                .innerJoin(tags, and(eq(tags.organizationId, contactTags.organizationId), eq(tags.id, contactTags.tagId)))
                .where(
                  and(
                    eq(contactTags.organizationId, organizationId),
                    eq(contactTags.contactId, contacts.id),
                    eq(sql`lower(${tags.name})`, filters.tag.toLowerCase()),
                  ),
                ),
            )
          : undefined,
        filters.companyId ? eq(contacts.companyId, filters.companyId) : undefined,
        filters.cursor ? lt(contacts.id, filters.cursor) : undefined,
      ),
    )
    .orderBy(desc(contacts.id))
    .limit(PAGE_SIZE + 1);
}

export async function findContact(organizationId: string, id: string) {
  const [row] = await db.select(withCompany).from(contacts).leftJoin(companies, companyJoin).where(byId(organizationId, id));
  return row;
}

/** Returns nothing if this idempotency key was already used. */
export async function insertContact(tx: Executor, organizationId: string, input: Omit<CreateContactInput, "tags">, idempotencyKey?: string) {
  const [row] = await tx
    .insert(contacts)
    .values({ ...input, organizationId, idempotencyKey })
    .onConflictDoNothing({ target: [contacts.organizationId, contacts.idempotencyKey] })
    .returning(columns);
  return row;
}

export async function findContactByKey(executor: Executor, organizationId: string, key: string) {
  const [row] = await executor
    .select(columns)
    .from(contacts)
    .where(and(eq(contacts.organizationId, organizationId), eq(contacts.idempotencyKey, key)));
  return row;
}

export async function updateContactRow(tx: Executor, organizationId: string, id: string, values: Omit<UpdateContactInput, "tags"> & { archivedAt?: Date | null }) {
  const [row] = await tx.update(contacts).set({ ...values, updatedAt: new Date() }).where(byId(organizationId, id)).returning(columns);
  return row;
}

/** For select fields. Limited, so a huge workspace can't produce a huge page. */
export async function findContactOptions(organizationId: string) {
  return db
    .select({ id: contacts.id, name: contacts.name })
    .from(contacts)
    .where(and(eq(contacts.organizationId, organizationId), isNull(contacts.archivedAt)))
    .orderBy(asc(contacts.name), asc(contacts.id))
    .limit(500);
}

export async function insertNote(tx: Executor, values: { organizationId: string; contactId: string; authorUserId: string; kind: NoteKind; body: string }) {
  const [row] = await tx.insert(notes).values(values).returning({ id: notes.id, kind: notes.kind, body: notes.body, createdAt: notes.createdAt });
  return row;
}

export async function findNotes(organizationId: string, contactId: string) {
  return db
    .select({ id: notes.id, kind: notes.kind, body: notes.body, createdAt: notes.createdAt, author: users.name })
    .from(notes)
    .innerJoin(users, eq(users.id, notes.authorUserId))
    .where(and(eq(notes.organizationId, organizationId), eq(notes.contactId, contactId)))
    .orderBy(desc(notes.id))
    .limit(100);
}

/** Makes the contact's tags exactly `names`, creating any that are new to the workspace. */
export async function replaceTags(tx: Executor, organizationId: string, contactId: string, names: string[]) {
  const ofContact = and(eq(contactTags.organizationId, organizationId), eq(contactTags.contactId, contactId));
  await tx.delete(contactTags).where(ofContact);
  if (!names.length) return;
  await tx.insert(tags).values(names.map((name) => ({ organizationId, name }))).onConflictDoNothing();
  const rows = await tx
    .select({ id: tags.id })
    .from(tags)
    .where(and(eq(tags.organizationId, organizationId), inArray(sql`lower(${tags.name})`, names.map((name) => name.toLowerCase()))));
  await tx.insert(contactTags).values(rows.map(({ id }) => ({ organizationId, contactId, tagId: id }))).onConflictDoNothing();
}

export async function findTagsByContact(organizationId: string, contactIds: string[]) {
  const byContact = new Map<string, string[]>();
  if (!contactIds.length) return byContact;
  const rows = await db
    .select({ contactId: contactTags.contactId, name: tags.name })
    .from(contactTags)
    .innerJoin(tags, and(eq(tags.organizationId, contactTags.organizationId), eq(tags.id, contactTags.tagId)))
    .where(and(eq(contactTags.organizationId, organizationId), inArray(contactTags.contactId, contactIds)))
    .orderBy(asc(tags.name));
  for (const { contactId, name } of rows) byContact.set(contactId, [...(byContact.get(contactId) ?? []), name]);
  return byContact;
}

/** Only tags in use, so the filter never offers one that finds nothing. */
export async function findUsedTags(organizationId: string) {
  const rows = await db
    .selectDistinct({ name: tags.name })
    .from(tags)
    .innerJoin(contactTags, and(eq(contactTags.organizationId, tags.organizationId), eq(contactTags.tagId, tags.id)))
    .where(eq(tags.organizationId, organizationId))
    .orderBy(asc(tags.name));
  return rows.map(({ name }) => name);
}
