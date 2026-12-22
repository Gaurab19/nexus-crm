import { assertJson, ok, parseId, parseJson, route } from "@/lib/http";
import { moveDealSchema } from "@/modules/deals/schemas";
import { moveDeal } from "@/modules/deals/service";
import { requireApiWorkspace } from "@/modules/organizations/context";

type Context = { params: Promise<{ slug: string; id: string }> };

export const POST = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug, id } = await params;
  const context = await requireApiWorkspace(request, slug);
  const input = await parseJson(request, moveDealSchema);
  return ok(await moveDeal(context, parseId(id), input));
});
