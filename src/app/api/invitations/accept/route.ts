import { assertJson, ok, parseJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/session";
import { acceptInvitationSchema } from "@/modules/organizations/schemas";
import { acceptInvitation } from "@/modules/organizations/team-service";

export const POST = route(async (request: Request) => {
  assertJson(request);
  const user = await requireApiUser(request);
  const { token } = await parseJson(request, acceptInvitationSchema);
  return ok(await acceptInvitation(user, token));
});
