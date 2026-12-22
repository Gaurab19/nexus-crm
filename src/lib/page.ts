import "server-only";
import { notFound } from "next/navigation";
import type { z } from "zod";
import { NotFoundError } from "./errors";

/** For pages: turns our NotFoundError into Next's 404 page. */
export async function loadOr404<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
}

/** Filters from a hand-edited or outdated link are dropped, so the page still opens. */
export function parseFilters<T extends z.ZodType>(schema: T, searchParams: unknown): z.output<T> {
  const result = schema.safeParse(searchParams);
  return result.success ? result.data : schema.parse({});
}

type Option = { id: string; name: string };

/**
 * Makes sure the current choice is in the list even if it's archived or past the list's limit. Otherwise saving an
 * unrelated edit would silently clear it.
 */
export function toOptions(options: Option[], current?: { id: string | null; name: string | null }) {
  const all = current?.id && current.name && !options.some(({ id }) => id === current.id)
    ? [{ id: current.id, name: current.name }, ...options]
    : options;
  return all.map(({ id, name }) => ({ value: id, label: name }));
}
