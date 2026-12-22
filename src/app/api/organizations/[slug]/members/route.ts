import { ok, route } from "@/lib/http";
import { requireApiWorkspace } from "@/modules/organizations/context";
import { listMembers } from "@/modules/organizations/service";

type Context = { params: Promise<{ slug: string }> };

export const GET = route(async (request: Request, { params }: Context) => {
  const { slug } = await params;
  return ok(await listMembers(await requireApiWorkspace(request, slug)));
});
