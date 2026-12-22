import { assertJson, ok, parseId, parseJson, route } from "@/lib/http";
import { archivedSchema } from "@/lib/validation";
import { setCompanyArchived } from "@/modules/companies/service";
import { requireApiWorkspace } from "@/modules/organizations/context";

type Context = { params: Promise<{ slug: string; id: string }> };

export const PUT = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug, id } = await params;
  const context = await requireApiWorkspace(request, slug);
  const { archived } = await parseJson(request, archivedSchema);
  return ok(await setCompanyArchived(context, parseId(id), archived));
});
