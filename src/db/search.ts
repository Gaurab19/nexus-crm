import "server-only";
import { ilike, type Column } from "drizzle-orm";

/** Case-insensitive "contains". `%` and `_` typed by a person are matched as themselves, not as wildcards. */
export function contains(column: Column, text: string) {
  return ilike(column, `%${text.replace(/[\\%_]/g, "\\$&")}%`);
}

/** Finds "981 234" inside a stored "+977981234…". Ignored when the text holds no phone number. */
export function containsPhone(column: Column, text: string) {
  const digits = text.replace(/[\s().-]/g, "");
  return /^\+?\d{3,}$/.test(digits) ? contains(column, digits) : undefined;
}

export const PAGE_SIZE = 25;

/**
 * Turns PAGE_SIZE + 1 rows into a page. IDs are UUIDv7, which sort by creation time, so "newest first" is an
 * ORDER BY id and the last ID is the cursor. The next page starts with an index lookup however deep it is.
 */
export function toPage<T extends { id: string }>(rows: T[]) {
  const items = rows.slice(0, PAGE_SIZE);
  return { items, nextCursor: rows.length > PAGE_SIZE ? items[items.length - 1].id : null };
}
