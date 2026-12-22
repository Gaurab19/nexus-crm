import { ok, parseQuery, route } from "@/lib/http";
import { requireApiWorkspace } from "@/modules/organizations/context";
import { search, searchSchema } from "@/modules/search/service";

type Context = { params: Promise<{ slug: string }> };

export const GET = route(async (request: Request, { params }: Context) => {
  const { slug } = await params;
  const context = await requireApiWorkspace(request, slug);
  return ok(await search(context, parseQuery(request, searchSchema).q));
});
