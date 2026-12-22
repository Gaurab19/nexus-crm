import { assertJson, ok, parseJson, route } from "@/lib/http";
import { updateStages } from "@/modules/deals/pipeline";
import { listStages } from "@/modules/deals/service";
import { updateStagesSchema } from "@/modules/deals/schemas";
import { requireApiWorkspace } from "@/modules/organizations/context";

type Context = { params: Promise<{ slug: string }> };

export const PUT = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug } = await params;
  const context = await requireApiWorkspace(request, slug);
  await updateStages(context, await parseJson(request, updateStagesSchema));
  return ok({ stages: await listStages(context) });
});
