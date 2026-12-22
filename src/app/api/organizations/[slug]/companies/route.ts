import { assertJson, ok, parseJson, parseQuery, readIdempotencyKey, route } from "@/lib/http";
import { companyListSchema, createCompanySchema } from "@/modules/companies/schemas";
import { createCompany, listCompanies } from "@/modules/companies/service";
import { requireApiWorkspace } from "@/modules/organizations/context";

type Context = { params: Promise<{ slug: string }> };

export const GET = route(async (request: Request, { params }: Context) => {
  const { slug } = await params;
  const context = await requireApiWorkspace(request, slug);
  return ok(await listCompanies(context, parseQuery(request, companyListSchema)));
});

export const POST = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug } = await params;
  const context = await requireApiWorkspace(request, slug);
  const input = await parseJson(request, createCompanySchema);
  return ok(await createCompany(context, input, readIdempotencyKey(request)), 201);
});
