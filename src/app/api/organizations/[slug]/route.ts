import { assertJson, ok, parseJson, route } from "@/lib/http";
import { requireApiWorkspace } from "@/modules/organizations/context";
import { updateOrganizationSchema } from "@/modules/organizations/schemas";
import { updateOrganization } from "@/modules/organizations/service";

type Context = { params: Promise<{ slug: string }> };

export const GET = route(async (request: Request, { params }: Context) => {
  const { slug } = await params;
  const { organization, role } = await requireApiWorkspace(request, slug);
  return ok({ ...organization, role });
});

export const PATCH = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug } = await params;
  const context = await requireApiWorkspace(request, slug);
  const input = await parseJson(request, updateOrganizationSchema);
  return ok(await updateOrganization(context, input));
});
