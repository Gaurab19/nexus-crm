import { sql } from "drizzle-orm";
import { check, index, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { Currency } from "@/lib/money";
import { users } from "./auth";
import { primaryId, timestamps } from "./columns";

export const organizationRole = pgEnum("organization_role", ["owner", "admin", "member"]);

export const organizations = pgTable(
  "organizations",
  {
    id: primaryId(),
    name: text().notNull(),
    slug: text().notNull().unique("organizations_slug_unique"),
    /** Suggested for new deals and used by reports. Each deal still has its own. */
    currency: text().$type<Currency>().notNull().default("NPR"),
    ...timestamps,
  },
  (table) => [
    check("organizations_currency_format", sql`${table.currency} ~ '^[A-Z]{3}$'`),
    check("organizations_name_length", sql`char_length(${table.name}) between 1 and 80`),
    check(
      "organizations_slug_format",
      sql`char_length(${table.slug}) between 3 and 48 and ${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`,
    ),
  ],
);

export const organizationMembers = pgTable(
  "organization_members",
  {
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    // Restrict: deleting a user must not silently leave a workspace without an owner.
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    role: organizationRole().notNull(),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.organizationId, table.userId] }),
    // The primary key starts with organization_id, so it can't serve "which workspaces am I in?".
    index().on(table.userId),
  ],
);

export const invitations = pgTable(
  "invitations",
  {
    id: primaryId(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    /** Always stored in lower case. */
    email: text().notNull(),
    role: organizationRole().notNull(),
    /** SHA-256 of the secret in the link. Someone who reads this table can't use what they find. */
    tokenHash: text().notNull().unique(),
    invitedByUserId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    acceptedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("invitations_pending_unique")
      .on(table.organizationId, table.email)
      .where(sql`${table.acceptedAt} is null`),
  ],
);
