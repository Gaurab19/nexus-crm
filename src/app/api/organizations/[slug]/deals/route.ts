import { assertJson, ok, parseJson, readIdempotencyKey, route } from "@/lib/http";
import { createDealSchema } from "@/modules/deals/schemas";
import { createDeal, getBoard } from "@/modules/deals/service";
import { requireApiWorkspace } from "@/modules/organizations/context";

type Context = { params: Promise<{ slug: string }> };

export const GET = route(async (request: Request, { params }: Context) => {
  const { slug } = await params;
  return ok(await getBoard(await requireApiWorkspace(request, slug)));
});

export const POST = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug } = await params;
  const context = await requireApiWorkspace(request, slug);
  const input = await parseJson(request, createDealSchema);
  return ok(await createDeal(context, input, readIdempotencyKey(request)), 201);
});
