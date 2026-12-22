import { assertJson, ok, parseId, parseJson, route } from "@/lib/http";
import { requireApiWorkspace } from "@/modules/organizations/context";
import { updateTaskSchema } from "@/modules/tasks/schemas";
import { deleteTask, updateTask } from "@/modules/tasks/service";

type Context = { params: Promise<{ slug: string; id: string }> };

export const PATCH = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug, id } = await params;
  const context = await requireApiWorkspace(request, slug);
  const input = await parseJson(request, updateTaskSchema);
  return ok(await updateTask(context, parseId(id), input));
});

export const DELETE = route(async (request: Request, { params }: Context) => {
  const { slug, id } = await params;
  await deleteTask(await requireApiWorkspace(request, slug), parseId(id));
  return ok(null);
});
