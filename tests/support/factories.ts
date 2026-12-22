import { randomUUID } from "node:crypto";
import { db } from "@/db";
import { auth } from "@/modules/auth/auth";
import type { Role } from "@/modules/organizations/permissions";
import { insertMember } from "@/modules/organizations/repository";
import { createOrganization } from "@/modules/organizations/service";

// Every test creates its own users and workspaces, so files can run in parallel with no cleanup between them.
export const uniqueSlug = (prefix = "acme") => `${prefix}-${randomUUID().slice(0, 8)}`;

/** Signs up through Better Auth and returns the real session cookie. */
export async function createUser(name = "Test User") {
  const email = `${randomUUID()}@example.com`;
  const { headers, response } = await auth.api.signUpEmail({
    body: { name, email, password: "correct-horse-battery" },
    returnHeaders: true,
  });
  const cookie = headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  return { id: response.user.id, email, cookie };
}

export async function createWorkspace(ownerId: string, slug = uniqueSlug()) {
  return createOrganization(ownerId, { name: "Acme", slug });
}

export async function addMember(organizationId: string, userId: string, role: Role) {
  await insertMember(db, { organizationId, userId, role });
}

export function apiRequest(method: string, options: { cookie?: string; body?: unknown; contentType?: string } = {}) {
  const headers = new Headers();
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.body !== undefined) headers.set("content-type", options.contentType ?? "application/json");
  return new Request("http://localhost:3000/api/test", {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

export const withSlug = (slug: string) => ({ params: Promise.resolve({ slug }) });
