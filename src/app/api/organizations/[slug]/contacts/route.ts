import { assertJson, ok, parseJson, parseQuery, readIdempotencyKey, route } from "@/lib/http";
import { contactListSchema, createContactSchema } from "@/modules/contacts/schemas";
import { createContact, listContacts } from "@/modules/contacts/service";
import { requireApiWorkspace } from "@/modules/organizations/context";

type Context = { params: Promise<{ slug: string }> };

export const GET = route(async (request: Request, { params }: Context) => {
  const { slug } = await params;
  const context = await requireApiWorkspace(request, slug);
  return ok(await listContacts(context, parseQuery(request, contactListSchema)));
});

export const POST = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug } = await params;
  const context = await requireApiWorkspace(request, slug);
  const input = await parseJson(request, createContactSchema);
  return ok(await createContact(context, input, readIdempotencyKey(request)), 201);
});
