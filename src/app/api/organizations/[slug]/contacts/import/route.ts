import { assertJson, ok, parseJson, route } from "@/lib/http";
import { requireApiWorkspace } from "@/modules/organizations/context";
import { importContacts } from "@/modules/transfer/import";
import { importSchema } from "@/modules/transfer/schemas";

type Context = { params: Promise<{ slug: string }> };

export const POST = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug } = await params;
  const context = await requireApiWorkspace(request, slug);
  return ok(await importContacts(context, await parseJson(request, importSchema)));
});
