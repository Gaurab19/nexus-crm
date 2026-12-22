import { assertJson, ok, parseId, parseJson, route } from "@/lib/http";
import { createNoteSchema } from "@/modules/contacts/schemas";
import { addNote } from "@/modules/contacts/service";
import { requireApiWorkspace } from "@/modules/organizations/context";

type Context = { params: Promise<{ slug: string; id: string }> };

export const POST = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug, id } = await params;
  const context = await requireApiWorkspace(request, slug);
  const { body, kind } = await parseJson(request, createNoteSchema);
  return ok(await addNote(context, parseId(id), body, kind), 201);
});
