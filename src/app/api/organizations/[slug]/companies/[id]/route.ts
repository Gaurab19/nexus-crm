import { assertJson, ok, parseId, parseJson, route } from "@/lib/http";
import { updateCompanySchema } from "@/modules/companies/schemas";
import { getCompany, updateCompany } from "@/modules/companies/service";
import { requireApiWorkspace } from "@/modules/organizations/context";

type Context = { params: Promise<{ slug: string; id: string }> };

export const GET = route(async (request: Request, { params }: Context) => {
  const { slug, id } = await params;
  return ok(await getCompany(await requireApiWorkspace(request, slug), parseId(id)));
});

export const PATCH = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug, id } = await params;
  const context = await requireApiWorkspace(request, slug);
  const input = await parseJson(request, updateCompanySchema);
  return ok(await updateCompany(context, parseId(id), input));
});
