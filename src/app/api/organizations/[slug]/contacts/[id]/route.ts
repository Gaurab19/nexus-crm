import { assertJson, ok, parseId, parseJson, route } from "@/lib/http";
import { updateContactSchema } from "@/modules/contacts/schemas";
import { getContact, updateContact } from "@/modules/contacts/service";
import { requireApiWorkspace } from "@/modules/organizations/context";

type Context = { params: Promise<{ slug: string; id: string }> };

export const GET = route(async (request: Request, { params }: Context) => {
  const { slug, id } = await params;
  return ok(await getContact(await requireApiWorkspace(request, slug), parseId(id)));
});

export const PATCH = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug, id } = await params;
  const context = await requireApiWorkspace(request, slug);
  const input = await parseJson(request, updateContactSchema);
  return ok(await updateContact(context, parseId(id), input));
});
