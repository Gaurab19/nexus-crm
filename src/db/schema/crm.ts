import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { primaryId, timestamps } from "./columns";
import { organizationMembers, organizations } from "./organizations";

// Every table here belongs to a workspace. References between them include organization_id, so PostgreSQL itself
// rejects a contact in one workspace that points to a company in another. See docs/04-data-model.md.
//
// Drizzle can't express `ON DELETE SET NULL (column)`. Plain SET NULL would also clear organization_id, so the
// column list is added by hand in the migration. Keep it if you ever regenerate one of those foreign keys.

const organizationId = () =>
  uuid()
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" });

const recordColumns = {
  /** Set by the client. A repeated request with the same key returns the first result. */
  idempotencyKey: uuid(),
  archivedAt: timestamp({ withTimezone: true }),
  ...timestamps,
};

export const companies = pgTable(
  "companies",
  {
    id: primaryId(),
    organizationId: organizationId(),
    name: text().notNull(),
    industry: text(),
    website: text(),
    size: text(),
    address: text(),
    ...recordColumns,
  },
  (t) => [
    unique().on(t.organizationId, t.id),
    unique("companies_idempotency_unique").on(t.organizationId, t.idempotencyKey),
  ],
);

export const contacts = pgTable(
  "contacts",
  {
    id: primaryId(),
    organizationId: organizationId(),
    name: text().notNull(),
    email: text(),
    phone: text(),
    jobTitle: text(),
    leadSource: text(),
    companyId: uuid(),
    ...recordColumns,
  },
  (t) => [
    unique().on(t.organizationId, t.id),
    unique("contacts_idempotency_unique").on(t.organizationId, t.idempotencyKey),
    // Archived contacts don't block their address from being used again.
    uniqueIndex("contacts_email_unique")
      .on(t.organizationId, sql`lower(${t.email})`)
      .where(sql`${t.archivedAt} is null`),
    index().on(t.organizationId, t.companyId),
    foreignKey({
      name: "contacts_company_fk",
      columns: [t.organizationId, t.companyId],
      foreignColumns: [companies.organizationId, companies.id],
    }).onDelete("set null"),
  ],
);

export const pipelines = pgTable(
  "pipelines",
  { id: primaryId(), organizationId: organizationId(), name: text().notNull(), ...timestamps },
  (t) => [unique().on(t.organizationId, t.id)],
);

export const stageKind = pgEnum("stage_kind", ["open", "won", "lost"]);

export const pipelineStages = pgTable(
  "pipeline_stages",
  {
    id: primaryId(),
    organizationId: organizationId(),
    pipelineId: uuid().notNull(),
    name: text().notNull(),
    kind: stageKind().notNull(),
    position: integer().notNull(),
    ...timestamps,
  },
  (t) => [
    unique().on(t.organizationId, t.id),
    unique().on(t.pipelineId, t.position),
    foreignKey({
      name: "pipeline_stages_pipeline_fk",
      columns: [t.organizationId, t.pipelineId],
      foreignColumns: [pipelines.organizationId, pipelines.id],
    }).onDelete("cascade"),
  ],
);

export const deals = pgTable(
  "deals",
  {
    id: primaryId(),
    organizationId: organizationId(),
    name: text().notNull(),
    /** In minor units, for example cents. Floating point can't hold 0.10 exactly. */
    valueMinor: bigint({ mode: "number" }).notNull(),
    currency: text().notNull(),
    stageId: uuid().notNull(),
    contactId: uuid(),
    companyId: uuid(),
    ownerUserId: uuid(),
    expectedCloseOn: date(),
    closedAt: timestamp({ withTimezone: true }),
    lostReason: text(),
    ...recordColumns,
  },
  (t) => [
    unique().on(t.organizationId, t.id),
    unique("deals_idempotency_unique").on(t.organizationId, t.idempotencyKey),
    check("deals_value_not_negative", sql`${t.valueMinor} >= 0`),
    check("deals_currency_format", sql`${t.currency} ~ '^[A-Z]{3}$'`),
    index().on(t.organizationId, t.stageId),
    index().on(t.organizationId, t.contactId),
    index().on(t.organizationId, t.companyId),
    foreignKey({
      name: "deals_stage_fk",
      columns: [t.organizationId, t.stageId],
      foreignColumns: [pipelineStages.organizationId, pipelineStages.id],
    }).onDelete("no action"),
    foreignKey({
      name: "deals_contact_fk",
      columns: [t.organizationId, t.contactId],
      foreignColumns: [contacts.organizationId, contacts.id],
    }).onDelete("set null"),
    foreignKey({
      name: "deals_company_fk",
      columns: [t.organizationId, t.companyId],
      foreignColumns: [companies.organizationId, companies.id],
    }).onDelete("set null"),
    // The owner must be a member of this same workspace.
    foreignKey({
      name: "deals_owner_fk",
      columns: [t.organizationId, t.ownerUserId],
      foreignColumns: [organizationMembers.organizationId, organizationMembers.userId],
    }).onDelete("set null"),
  ],
);

const userId = () =>
  uuid()
    .notNull()
    .references((): AnyPgColumn => users.id, { onDelete: "restrict" });

export const noteKind = pgEnum("note_kind", ["note", "call", "meeting", "email"]);

export const notes = pgTable(
  "notes",
  {
    id: primaryId(),
    organizationId: organizationId(),
    contactId: uuid().notNull(),
    authorUserId: userId(),
    kind: noteKind().notNull().default("note"),
    body: text().notNull(),
    ...timestamps,
  },
  (t) => [
    index().on(t.organizationId, t.contactId),
    foreignKey({
      name: "notes_contact_fk",
      columns: [t.organizationId, t.contactId],
      foreignColumns: [contacts.organizationId, contacts.id],
    }).onDelete("cascade"),
  ],
);

export const activityType = pgEnum("activity_type", [
  "created",
  "updated",
  "archived",
  "restored",
  "note_added",
  "stage_changed",
  "reopened",
  "task_completed",
]);

/** What `payload` may hold. `subject` is the record's name at the time, so history stays readable after a rename. */
export type ActivityPayload = { subject: string; from?: string; to?: string; task?: string; kind?: "call" | "meeting" | "email" };

/** Append-only history. Exactly one of the three record columns is set. */
export const activities = pgTable(
  "activities",
  {
    id: primaryId(),
    organizationId: organizationId(),
    actorUserId: userId(),
    type: activityType().notNull(),
    companyId: uuid(),
    contactId: uuid(),
    dealId: uuid(),
    payload: jsonb().$type<ActivityPayload>().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("activities_one_subject", sql`num_nonnulls(${t.companyId}, ${t.contactId}, ${t.dealId}) = 1`),
    index().on(t.organizationId, t.id),
    index().on(t.organizationId, t.companyId, t.id),
    index().on(t.organizationId, t.contactId, t.id),
    index().on(t.organizationId, t.dealId, t.id),
    foreignKey({
      name: "activities_company_fk",
      columns: [t.organizationId, t.companyId],
      foreignColumns: [companies.organizationId, companies.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "activities_contact_fk",
      columns: [t.organizationId, t.contactId],
      foreignColumns: [contacts.organizationId, contacts.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "activities_deal_fk",
      columns: [t.organizationId, t.dealId],
      foreignColumns: [deals.organizationId, deals.id],
    }).onDelete("cascade"),
  ],
);

export const taskPriority = pgEnum("task_priority", ["low", "normal", "high"]);

export const tasks = pgTable(
  "tasks",
  {
    id: primaryId(),
    organizationId: organizationId(),
    title: text().notNull(),
    dueOn: date(),
    priority: taskPriority().notNull().default("normal"),
    assigneeUserId: uuid(),
    contactId: uuid(),
    dealId: uuid(),
    createdByUserId: userId(),
    completedAt: timestamp({ withTimezone: true }),
    idempotencyKey: uuid(),
    ...timestamps,
  },
  (t) => [
    unique("tasks_idempotency_unique").on(t.organizationId, t.idempotencyKey),
    index().on(t.organizationId, t.dueOn),
    index().on(t.organizationId, t.contactId),
    index().on(t.organizationId, t.dealId),
    foreignKey({
      name: "tasks_assignee_fk",
      columns: [t.organizationId, t.assigneeUserId],
      foreignColumns: [organizationMembers.organizationId, organizationMembers.userId],
    }).onDelete("set null"),
    foreignKey({
      name: "tasks_contact_fk",
      columns: [t.organizationId, t.contactId],
      foreignColumns: [contacts.organizationId, contacts.id],
    }).onDelete("set null"),
    foreignKey({
      name: "tasks_deal_fk",
      columns: [t.organizationId, t.dealId],
      foreignColumns: [deals.organizationId, deals.id],
    }).onDelete("set null"),
  ],
);

export const tags = pgTable(
  "tags",
  { id: primaryId(), organizationId: organizationId(), name: text().notNull(), ...timestamps },
  (t) => [
    unique().on(t.organizationId, t.id),
    uniqueIndex("tags_name_unique").on(t.organizationId, sql`lower(${t.name})`),
  ],
);

export const contactTags = pgTable(
  "contact_tags",
  { organizationId: organizationId(), contactId: uuid().notNull(), tagId: uuid().notNull() },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.contactId, t.tagId] }),
    index().on(t.organizationId, t.tagId),
    foreignKey({
      name: "contact_tags_contact_fk",
      columns: [t.organizationId, t.contactId],
      foreignColumns: [contacts.organizationId, contacts.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "contact_tags_tag_fk",
      columns: [t.organizationId, t.tagId],
      foreignColumns: [tags.organizationId, tags.id],
    }).onDelete("cascade"),
  ],
);
