import { assertJson, ok, parseJson, parseQuery, readIdempotencyKey, route } from "@/lib/http";
import { requireApiWorkspace } from "@/modules/organizations/context";
import { createTaskSchema, taskListSchema } from "@/modules/tasks/schemas";
import { createTask, listTasks } from "@/modules/tasks/service";

type Context = { params: Promise<{ slug: string }> };

export const GET = route(async (request: Request, { params }: Context) => {
  const { slug } = await params;
  const context = await requireApiWorkspace(request, slug);
  const { who, status } = parseQuery(request, taskListSchema);
  return ok(await listTasks(context, { status, assigneeUserId: who === "me" ? context.userId : undefined }));
});

export const POST = route(async (request: Request, { params }: Context) => {
  assertJson(request);
  const { slug } = await params;
  const context = await requireApiWorkspace(request, slug);
  const input = await parseJson(request, createTaskSchema);
  return ok(await createTask(context, input, readIdempotencyKey(request)), 201);
});
