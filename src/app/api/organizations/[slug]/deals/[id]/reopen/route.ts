import { assertJson, ok, parseId, route } from "@/lib/http";
import { reopenDeal } from "@/modules/deals/service";
import { requireApiWorkspace } from "@/modules/organizations/context";

type Context = { params: Promise<{ slug: string; id: string }> };

export const POST = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug, id } = await params;
  return ok(await reopenDeal(await requireApiWorkspace(request, slug), parseId(id)));
});
