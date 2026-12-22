import { assertJson, ok, parseJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/session";
import { requireApiWorkspace } from "@/modules/organizations/context";
import { createInvitationSchema } from "@/modules/organizations/schemas";
import { inviteMember, listInvitations } from "@/modules/organizations/team-service";

type Context = { params: Promise<{ slug: string }> };

export const GET = route(async (request: Request, { params }: Context) => {
  const { slug } = await params;
  return ok(await listInvitations(await requireApiWorkspace(request, slug)));
});

export const POST = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug } = await params;
  const context = await requireApiWorkspace(request, slug);
  const input = await parseJson(request, createInvitationSchema);
  return ok(await inviteMember(context, await requireApiUser(request), input), 201);
});
