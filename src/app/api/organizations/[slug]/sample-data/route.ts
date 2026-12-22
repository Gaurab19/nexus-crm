import { assertJson, ok, route } from "@/lib/http";
import { addSampleData } from "@/modules/onboarding/service";
import { requireApiWorkspace } from "@/modules/organizations/context";

type Context = { params: Promise<{ slug: string }> };

export const POST = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug } = await params;
  await addSampleData(await requireApiWorkspace(request, slug));
  return ok(null, 201);
});
