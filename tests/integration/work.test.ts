import { beforeAll, describe, expect, test } from "vitest";
import * as taskRoute from "@/app/api/organizations/[slug]/tasks/[id]/route";
import * as tasksRoute from "@/app/api/organizations/[slug]/tasks/route";
import * as searchRoute from "@/app/api/organizations/[slug]/search/route";
import { listActivities } from "@/modules/activities/service";
import { createContact, getContact, listContacts, updateContact } from "@/modules/contacts/service";
import { getDashboard } from "@/modules/dashboard/service";
import { updateStages } from "@/modules/deals/pipeline";
import { createDeal, listStages } from "@/modules/deals/service";
import { addSampleData } from "@/modules/onboarding/service";
import { resolveWorkspace } from "@/modules/organizations/context";
import { search } from "@/modules/search/service";
import { createTask, listTasks, updateTask } from "@/modules/tasks/service";
import { addMember, apiRequest, createUser, createWorkspace, withSlug } from "../support/factories";

async function setUp() {
  const user = await createUser();
  const workspace = await createWorkspace(user.id);
  return { user, workspace, context: await resolveWorkspace(user.id, workspace.slug) };
}
type Tenant = Awaited<ReturnType<typeof setUp>>;
let acme: Tenant;
let globex: Tenant;
beforeAll(async () => {
  [acme, globex] = await Promise.all([setUp(), setUp()]);
});

describe("tasks", () => {
  test("another workspace can't see, change, delete or link to a task's records", async () => {
    const contact = await createContact(acme.context, { name: "Secret Contact" });
    const task = await createTask(acme.context, { title: "Secret task", priority: "normal", contactId: contact.id });
    const at = { params: Promise.resolve({ slug: globex.workspace.slug, id: task.id }) };
    const { cookie } = globex.user;
    expect((await taskRoute.PATCH(apiRequest("PATCH", { cookie, body: { title: "Stolen" } }), at)).status).toBe(404);
    expect((await taskRoute.DELETE(apiRequest("DELETE", { cookie }), at)).status).toBe(404);
    expect(await listTasks(globex.context)).toEqual([]);
    for (const link of [{ contactId: contact.id }, { assigneeUserId: acme.user.id }]) {
      const response = await tasksRoute.POST(apiRequest("POST", { cookie, body: { title: "Sneaky", ...link } }), withSlug(globex.workspace.slug));
      expect(response.status).toBe(422);
    }
  });

  test("completing it is recorded once, and editing keeps its priority", async () => {
    const contact = await createContact(acme.context, { name: "Ada" });
    const task = await createTask(acme.context, { title: "Call", priority: "high", contactId: contact.id });
    const at = () => ({ params: Promise.resolve({ slug: acme.workspace.slug, id: task.id }) });
    await taskRoute.PATCH(apiRequest("PATCH", { cookie: acme.user.cookie, body: { title: "Call back" } }), at());
    expect((await listTasks(acme.context, { contactId: contact.id }))[0]).toMatchObject({ title: "Call back", priority: "high" });

    await Promise.all([updateTask(acme.context, task.id, { completed: true }), updateTask(acme.context, task.id, { completed: true })]);
    const history = await listActivities(acme.context, { contactId: contact.id });
    expect(history.filter(({ type }) => type === "task_completed")).toMatchObject([{ payload: { subject: "Ada", task: "Call back" } }]);
  });
});

describe("tags", () => {
  test("are shared ignoring case, filter the list, and stay inside the workspace", async () => {
    const one = await createContact(acme.context, { name: "One", tags: ["VIP", "Partner"] });
    await createContact(acme.context, { name: "Two", tags: ["vip"] });
    await createContact(globex.context, { name: "Other", tags: ["VIP"] });
    const names = async (tag: string) => (await listContacts(acme.context, { tag })).items.map(({ name }) => name);
    expect(await names("vip")).toEqual(["Two", "One"]);
    await updateContact(acme.context, one.id, { tags: ["Partner"] });
    expect(await names("VIP")).toEqual(["Two"]);
    await updateContact(acme.context, one.id, { phone: "123" });
    expect((await getContact(acme.context, one.id)).tags).toEqual(["Partner"]);
  });
});

test("search finds only this workspace's records", async () => {
  await createContact(acme.context, { name: "Findable Person" });
  expect((await search(acme.context, "findable")).contacts).toHaveLength(1);
  expect((await search(globex.context, "findable")).contacts).toEqual([]);
  const at = withSlug(acme.workspace.slug);
  expect((await searchRoute.GET(apiRequest("GET", { cookie: globex.user.cookie }), at)).status).toBe(404);
});

describe("deal stages", () => {
  test("can be renamed, reordered, added and removed, with Won and Lost last", async () => {
    const { context } = await setUp();
    const [qualified, meeting] = await listStages(context);
    await updateStages(context, { stages: [{ id: meeting.id, name: "Call" }, { name: "Trial" }, { id: qualified.id, name: "Qualified" }] });
    expect((await listStages(context)).map(({ name }) => name)).toEqual(["Call", "Trial", "Qualified", "Won", "Lost"]);
  });

  test("a stage that holds deals can't be removed, and nothing else changes", async () => {
    const { context } = await setUp();
    await createDeal(context, { name: "Deal", value: 1, currency: "USD" });
    const before = await listStages(context);
    await expect(updateStages(context, { stages: [{ id: before[1].id, name: "Renamed" }] })).rejects.toMatchObject({ status: 409 });
    expect(await listStages(context)).toEqual(before);
  });

  test("members can't change them, and another workspace's stage is refused", async () => {
    const member = await createUser();
    await addMember(acme.workspace.id, member.id, "member");
    const stages = [{ name: "Mine" }];
    await expect(updateStages(await resolveWorkspace(member.id, acme.workspace.slug), { stages })).rejects.toMatchObject({ status: 403 });
    const [foreign] = await listStages(globex.context);
    await expect(updateStages(acme.context, { stages: [{ id: foreign.id, name: "Mine" }] })).rejects.toMatchObject({ status: 422 });
  });
});

test("sample data added twice at once appears once", async () => {
  const { context } = await setUp();
  await Promise.allSettled([addSampleData(context), addSampleData(context)]);
  await addSampleData(context);
  expect(await getDashboard(context)).toMatchObject({ contacts: 4, companies: 3 });
  expect(await listTasks(context)).toHaveLength(3);
});
