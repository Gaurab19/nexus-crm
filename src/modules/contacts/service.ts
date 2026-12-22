import "server-only";
import { db } from "@/db";
import { isForeignKeyViolation, isUniqueViolation } from "@/db/errors";
import { toPage } from "@/db/search";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { recordActivity } from "@/modules/activities/repository";
import { assertCan, type WorkspaceContext } from "@/modules/organizations/context";
import * as repository from "./repository";
import type { ContactFilters, CreateContactInput, NoteKind, UpdateContactInput } from "./schemas";

/** The database decides these cases. This only turns its answer into one a person can act on. */
function explain(error: unknown): unknown {
  if (isUniqueViolation(error, "contacts_email_unique")) {
    const message = "Another contact already uses this email.";
    return new ConflictError(message, { email: [message] });
  }
  if (isForeignKeyViolation(error, "contacts_company_fk")) {
    return new ValidationError({ companyId: ["Choose a company from the list."] });
  }
  return error;
}

export async function listContacts(context: WorkspaceContext, filters: ContactFilters) {
  assertCan(context, "records:read");
  const { items, nextCursor } = toPage(await repository.findContacts(context.organization.id, filters));
  // One extra query for the whole page, not one per contact.
  const tags = await repository.findTagsByContact(context.organization.id, items.map(({ id }) => id));
  return { items: items.map((contact) => ({ ...contact, tags: tags.get(contact.id) ?? [] })), nextCursor };
}

export async function listTags(context: WorkspaceContext) {
  assertCan(context, "records:read");
  return repository.findUsedTags(context.organization.id);
}

export async function listContactOptions(context: WorkspaceContext) {
  assertCan(context, "records:read");
  return repository.findContactOptions(context.organization.id);
}

export async function getContact(context: WorkspaceContext, id: string) {
  assertCan(context, "records:read");
  const contact = await repository.findContact(context.organization.id, id);
  if (!contact) throw new NotFoundError();
  const tags = await repository.findTagsByContact(context.organization.id, [id]);
  return { ...contact, tags: tags.get(id) ?? [] };
}

export async function createContact(context: WorkspaceContext, { tags = [], ...input }: CreateContactInput, idempotencyKey?: string) {
  assertCan(context, "records:write");
  const organizationId = context.organization.id;
  try {
    return await db.transaction(async (tx) => {
      const contact = await repository.insertContact(tx, organizationId, input, idempotencyKey);
      if (!contact) return repository.findContactByKey(tx, organizationId, idempotencyKey!);
      await repository.replaceTags(tx, organizationId, contact.id, tags);
      await recordActivity(tx, context, "created", { contactId: contact.id }, { subject: contact.name });
      return contact;
    });
  } catch (error) {
    // A repeat of a request with an email can hit the email rule before the key rule, so look for the key too.
    if (idempotencyKey && isUniqueViolation(error, "contacts_email_unique")) {
      const existing = await repository.findContactByKey(db, organizationId, idempotencyKey);
      if (existing) return existing;
    }
    throw explain(error);
  }
}

export async function updateContact(context: WorkspaceContext, id: string, { tags, ...input }: UpdateContactInput) {
  assertCan(context, "records:write");
  try {
    return await db.transaction(async (tx) => {
      const contact = await repository.updateContactRow(tx, context.organization.id, id, input);
      if (!contact) throw new NotFoundError();
      if (tags) await repository.replaceTags(tx, context.organization.id, id, tags);
      await recordActivity(tx, context, "updated", { contactId: id }, { subject: contact.name });
      return contact;
    });
  } catch (error) {
    throw explain(error);
  }
}

export async function setContactArchived(context: WorkspaceContext, id: string, archived: boolean) {
  assertCan(context, "records:archive");
  try {
    return await db.transaction(async (tx) => {
      const contact = await repository.updateContactRow(tx, context.organization.id, id, {
        archivedAt: archived ? new Date() : null,
      });
      if (!contact) throw new NotFoundError();
      await recordActivity(tx, context, archived ? "archived" : "restored", { contactId: id }, { subject: contact.name });
      return contact;
    });
  } catch (error) {
    // Restoring can fail if someone else has taken the address in the meantime.
    throw explain(error);
  }
}

export async function listNotes(context: WorkspaceContext, contactId: string) {
  assertCan(context, "records:read");
  return repository.findNotes(context.organization.id, contactId);
}

export async function addNote(context: WorkspaceContext, contactId: string, body: string, kind: NoteKind = "note") {
  assertCan(context, "records:write");
  const contact = await getContact(context, contactId);
  return db.transaction(async (tx) => {
    const note = await repository.insertNote(tx, {
      organizationId: context.organization.id,
      contactId,
      authorUserId: context.userId,
      kind,
      body,
    });
    await recordActivity(tx, context, "note_added", { contactId }, { subject: contact.name, kind: kind === "note" ? undefined : kind });
    return note;
  });
}
