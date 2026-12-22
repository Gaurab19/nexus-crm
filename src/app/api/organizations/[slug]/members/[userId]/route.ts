import { assertJson, ok, parseId, parseJson, route } from "@/lib/http";
import { requireApiWorkspace } from "@/modules/organizations/context";
import { updateMemberSchema } from "@/modules/organizations/schemas";
import { changeMemberRole, removeMember } from "@/modules/organizations/team-service";

type Context = { params: Promise<{ slug: string; userId: string }> };

export const PATCH = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug, userId } = await params;
  const context = await requireApiWorkspace(request, slug);
  const { role } = await parseJson(request, updateMemberSchema);
  await changeMemberRole(context, parseId(userId), role);
  return ok(null);
});

export const DELETE = route(async (request: Request, { params }: Context) => {
  const { slug, userId } = await params;
  await removeMember(await requireApiWorkspace(request, slug), parseId(userId));
  return ok(null);
});
