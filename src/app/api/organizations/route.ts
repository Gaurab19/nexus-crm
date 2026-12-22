import { assertJson, ok, parseJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/session";
import { createOrganizationSchema } from "@/modules/organizations/schemas";
import { createOrganization, listOrganizations } from "@/modules/organizations/service";

export const GET = route(async (request: Request) => {
  const user = await requireApiUser(request);
  return ok(await listOrganizations(user.id));
});

export const POST = route(async (request: Request) => {
  assertJson(request);
  const user = await requireApiUser(request);
  const input = await parseJson(request, createOrganizationSchema);
  return ok(await createOrganization(user.id, input), 201);
});
