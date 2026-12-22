import { ok, parseId, route } from "@/lib/http";
import { requireApiWorkspace } from "@/modules/organizations/context";
import { cancelInvitation } from "@/modules/organizations/team-service";

type Context = { params: Promise<{ slug: string; id: string }> };

export const DELETE = route(async (request: Request, { params }: Context) => {
  const { slug, id } = await params;
  await cancelInvitation(await requireApiWorkspace(request, slug), parseId(id));
  return ok(null);
});
