import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, test } from "vitest";
import * as companyRoute from "@/app/api/organizations/[slug]/companies/[id]/route";
import * as companyArchived from "@/app/api/organizations/[slug]/companies/[id]/archived/route";
import * as companiesRoute from "@/app/api/organizations/[slug]/companies/route";
import * as contactRoute from "@/app/api/organizations/[slug]/contacts/[id]/route";
import * as contactArchived from "@/app/api/organizations/[slug]/contacts/[id]/archived/route";
import * as notesRoute from "@/app/api/organizations/[slug]/contacts/[id]/notes/route";
import * as contactsRoute from "@/app/api/organizations/[slug]/contacts/route";
import * as dealRoute from "@/app/api/organizations/[slug]/deals/[id]/route";
import * as dealArchived from "@/app/api/organizations/[slug]/deals/[id]/archived/route";
import * as moveRoute from "@/app/api/organizations/[slug]/deals/[id]/move/route";
import * as reopenRoute from "@/app/api/organizations/[slug]/deals/[id]/reopen/route";
import * as dealsRoute from "@/app/api/organizations/[slug]/deals/route";
import { db } from "@/db";
import { companies, contacts, deals } from "@/db/schema";
import { listActivities } from "@/modules/activities/service";
import { listCompanies } from "@/modules/companies/service";
import { createContact, listContacts, listNotes } from "@/modules/contacts/service";
import { getDashboard } from "@/modules/dashboard/service";
import { createDeal, getBoard, getDeal, moveDeal } from "@/modules/deals/service";
import { resolveWorkspace, type WorkspaceContext } from "@/modules/organizations/context";
import { addMember, apiRequest, createUser, createWorkspace } from "../support/factories";

async function setUp(name: string) {
  const user = await createUser(name);
  const workspace = await createWorkspace(user.id);
  const context = await resolveWorkspace(user.id, workspace.slug);
  const at = { params: Promise.resolve({ slug: workspace.slug }) };
  const post = async (route: { POST: (r: Request, c: typeof at) => Promise<Response> }, body: object) => {
    const response = await route.POST(apiRequest("POST", { cookie: user.cookie, body }), at);
    expect(response.status).toBe(201);
    return (await response.json()).data as { id: string };
  };
  const company = await post(companiesRoute, { name: `${name} Company` });
  const contact = await post(contactsRoute, { name: `${name} Contact`, email: "same@example.com", companyId: company.id });
  const deal = await post(dealsRoute, { name: `${name} Deal`, value: "100", currency: "USD", companyId: company.id, contactId: contact.id, ownerUserId: user.id });
  return { user, workspace, context, at, company, contact, deal };
}
type Tenant = Awaited<ReturnType<typeof setUp>>;
const record = (slug: string, id: string) => ({ params: Promise.resolve({ slug, id }) });

let acme: Tenant;
let globex: Tenant;
beforeAll(async () => {
  [acme, globex] = await Promise.all([setUp("Acme"), setUp("Globex")]);
});

describe("isolation between workspaces", () => {
  const calls = (cookie: string, slug: string) => {
    const send = (method: string, body?: unknown) => apiRequest(method, { cookie, body });
    const move = { fromStageId: randomUUID(), toStageId: randomUUID() };
    return [
      companyRoute.GET(send("GET"), record(slug, acme.company.id)),
      companyRoute.PATCH(send("PATCH", { name: "Stolen" }), record(slug, acme.company.id)),
      companyArchived.PUT(send("PUT", { archived: true }), record(slug, acme.company.id)),
      contactRoute.GET(send("GET"), record(slug, acme.contact.id)),
      contactRoute.PATCH(send("PATCH", { name: "Stolen" }), record(slug, acme.contact.id)),
      contactArchived.PUT(send("PUT", { archived: true }), record(slug, acme.contact.id)),
      notesRoute.POST(send("POST", { body: "Hello" }), record(slug, acme.contact.id)),
      dealRoute.GET(send("GET"), record(slug, acme.deal.id)),
      dealRoute.PATCH(send("PATCH", { name: "Stolen" }), record(slug, acme.deal.id)),
      dealArchived.PUT(send("PUT", { archived: true }), record(slug, acme.deal.id)),
      moveRoute.POST(send("POST", move), record(slug, acme.deal.id)),
      reopenRoute.POST(send("POST", {}), record(slug, acme.deal.id)),
    ];
  };

  test("an outsider gets 404 through the owner's workspace and through their own", async () => {
    for (const slug of [acme.workspace.slug, globex.workspace.slug]) {
      const responses = await Promise.all(calls(globex.user.cookie, slug));
      expect(responses.map(({ status }) => status)).toEqual(Array(12).fill(404));
    }
    expect((await getDeal(acme.context, acme.deal.id)).name).toBe("Acme Deal");
  });

  test("without a session every route answers 401", async () => {
    const responses = await Promise.all(calls("", acme.workspace.slug));
    expect(responses.map(({ status }) => status)).toEqual(Array(12).fill(401));
  });

  test("lists, history, counts and totals hold only the workspace's own data", async () => {
    const own = [globex.company.id, globex.contact.id, globex.deal.id];
    const found = await listCompanies(globex.context, {});
    expect(found.items).toMatchObject([{ id: own[0], contactCount: 1 }]);
    expect((await listContacts(globex.context, {})).items.map(({ id }) => id)).toEqual([own[1]]);
    expect((await getBoard(globex.context)).deals.map(({ id }) => id)).toEqual([own[2]]);
    const history = await listActivities(globex.context);
    expect(history.map(({ payload }) => payload.subject).every((subject) => subject.startsWith("Globex"))).toBe(true);
    const dashboard = await getDashboard(globex.context);
    expect(dashboard).toMatchObject({ contacts: 1, companies: 1 });
    expect(dashboard.stages[0]).toMatchObject({ deals: 1, minor: 10000 });
  });

  test("a record can't be linked to another workspace's company, contact or member", async () => {
    const post = (route: typeof dealsRoute | typeof contactsRoute, body: object) =>
      route.POST(apiRequest("POST", { cookie: globex.user.cookie, body }), globex.at);
    const deal = { name: "Sneaky", value: "1", currency: "USD" };
    const cases = [
      [await post(contactsRoute, { name: "Sneaky", companyId: acme.company.id }), "companyId"],
      [await post(dealsRoute, { ...deal, companyId: acme.company.id }), "companyId"],
      [await post(dealsRoute, { ...deal, contactId: acme.contact.id }), "contactId"],
      [await post(dealsRoute, { ...deal, ownerUserId: acme.user.id }), "ownerUserId"],
    ] as const;
    for (const [response, field] of cases) {
      expect(response.status).toBe(422);
      expect(Object.keys((await response.json()).error.fieldErrors)).toEqual([field]);
    }
  });
});

describe("roles", () => {
  test("a member can add and edit records but not archive them", async () => {
    const tenant = await setUp("Roles");
    const member = await createUser("Member");
    await addMember(tenant.workspace.id, member.id, "member");
    const { slug } = tenant.workspace;
    const send = (method: string, body: unknown) => apiRequest(method, { cookie: member.cookie, body });

    expect((await contactsRoute.POST(send("POST", { name: "New" }), tenant.at)).status).toBe(201);
    expect((await contactRoute.PATCH(send("PATCH", { name: "Edited" }), record(slug, tenant.contact.id))).status).toBe(200);
    for (const [route, id] of [[companyArchived, tenant.company.id], [contactArchived, tenant.contact.id], [dealArchived, tenant.deal.id]] as const) {
      expect((await route.PUT(send("PUT", { archived: true }), record(slug, id))).status).toBe(403);
    }
  });
});

describe("repeated requests", () => {
  test("the same key sent at the same time creates one record", async () => {
    const tenant = await setUp("Repeat");
    const cases = [
      [companiesRoute, { name: "Once" }],
      [contactsRoute, { name: "Once", email: "once@example.com" }],
      [dealsRoute, { name: "Once", value: "5", currency: "USD" }],
    ] as const;
    for (const [route, body] of cases) {
      const key = randomUUID();
      const send = () => {
        const request = apiRequest("POST", { cookie: tenant.user.cookie, body });
        request.headers.set("idempotency-key", key);
        return route.POST(request, tenant.at);
      };
      const responses = await Promise.all([send(), send(), send()]);
      expect(responses.map(({ status }) => status)).toEqual([201, 201, 201]);
      const ids = await Promise.all(responses.map(async (response) => (await response.json()).data.id));
      expect(new Set(ids).size).toBe(1);
    }
    const history = await listActivities(tenant.context);
    expect(history.filter(({ payload }) => payload.subject === "Once")).toHaveLength(3);
  });
});

describe("contacts", () => {
  test("an email is unique per workspace, ignoring case, until its contact is archived", async () => {
    const tenant = await setUp("Email");
    const post = () => contactsRoute.POST(apiRequest("POST", { cookie: tenant.user.cookie, body: { name: "Copy", email: "SAME@example.com" } }), tenant.at);
    const setArchived = (archived: boolean) =>
      contactArchived.PUT(apiRequest("PUT", { cookie: tenant.user.cookie, body: { archived } }), record(tenant.workspace.slug, tenant.contact.id));

    expect((await post()).status).toBe(409);
    expect((await setArchived(true)).status).toBe(200);
    expect((await post()).status).toBe(201);
    expect((await setArchived(false)).status).toBe(409);
  });

  test("search treats % and _ as ordinary characters", async () => {
    const tenant = await setUp("Search");
    await createContact(tenant.context, { name: "100% Real" });
    const names = async (q: string) => (await listContacts(tenant.context, { q })).items.map(({ name }) => name);
    expect(await names("%")).toEqual(["100% Real"]);
    expect(await names("_")).toEqual([]);
    expect(await names("search COMPANY")).toEqual(["Search Contact"]);
  });

  test("pages cover every contact once, newest first", async () => {
    const tenant = await setUp("Pages");
    await db.insert(contacts).values(Array.from({ length: 59 }, (_, i) => ({ organizationId: tenant.workspace.id, name: `Person ${i}` })));
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await listContacts(tenant.context, { cursor });
      seen.push(...page.items.map(({ id }) => id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    expect(seen).toHaveLength(60);
    expect(seen).toEqual([...new Set(seen)].sort().reverse());
  });

  test("notes are saved with their author", async () => {
    const tenant = await setUp("Notes");
    const response = await notesRoute.POST(apiRequest("POST", { cookie: tenant.user.cookie, body: { body: " Call Friday " } }), record(tenant.workspace.slug, tenant.contact.id));
    expect(response.status).toBe(201);
    expect(await listNotes(tenant.context, tenant.contact.id)).toMatchObject([{ body: "Call Friday", author: "Notes" }]);
  });
});

test("deleting a company keeps its contacts and deals, in the same workspace", async () => {
  const tenant = await setUp("Delete");
  await db.delete(companies).where(eq(companies.id, tenant.company.id));
  const [contact] = await db.select().from(contacts).where(eq(contacts.id, tenant.contact.id));
  const [deal] = await db.select().from(deals).where(eq(deals.id, tenant.deal.id));
  expect(contact).toMatchObject({ organizationId: tenant.workspace.id, companyId: null });
  expect(deal).toMatchObject({ organizationId: tenant.workspace.id, companyId: null, contactId: tenant.contact.id });
});

describe("moving a deal", () => {
  async function newDeal(context: WorkspaceContext) {
    const { stages } = await getBoard(context);
    const deal = await createDeal(context, { name: "Deal", value: 5000, currency: "EUR" });
    const stage = Object.fromEntries(stages.map(({ name, id }) => [name, id]));
    return { deal, stage };
  }
  const conflict = { status: 409 };

  test("winning closes it, a closed deal can't be moved, and reopening starts it again", async () => {
    const { deal, stage } = await newDeal(acme.context);
    const won = await moveDeal(acme.context, deal.id, { fromStageId: stage.Qualified, toStageId: stage.Won });
    expect(won.closedAt).toBeInstanceOf(Date);
    await expect(moveDeal(acme.context, deal.id, { fromStageId: stage.Won, toStageId: stage.Lost })).rejects.toMatchObject(conflict);
    expect((await getDashboard(acme.context)).won).toEqual([{ currency: "EUR", deals: 1, minor: 5000 }]);

    const request = apiRequest("POST", { cookie: acme.user.cookie, body: {} });
    expect((await reopenRoute.POST(request, record(acme.workspace.slug, deal.id))).status).toBe(200);
    expect(await getDeal(acme.context, deal.id)).toMatchObject({ stageId: stage.Qualified, closedAt: null });
    const history = await listActivities(acme.context, { dealId: deal.id });
    expect(history.map(({ type }) => type)).toEqual(["reopened", "stage_changed", "created"]);
  });

  test("when two people move it at once, one wins and the other is told", async () => {
    const { deal, stage } = await newDeal(acme.context);
    const results = await Promise.allSettled(
      ["Meeting", "Proposal"].map((name) => moveDeal(acme.context, deal.id, { fromStageId: stage.Qualified, toStageId: stage[name] })),
    );
    expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(results.find((result) => result.status === "rejected")).toMatchObject({ reason: conflict });
    expect((await listActivities(acme.context, { dealId: deal.id })).filter(({ type }) => type === "stage_changed")).toHaveLength(1);
  });

  test("a stage from another workspace is refused", async () => {
    const { deal, stage } = await newDeal(acme.context);
    const { stages } = await getBoard(globex.context);
    await expect(moveDeal(acme.context, deal.id, { fromStageId: stage.Qualified, toStageId: stages[1].id })).rejects.toMatchObject({ status: 422 });
  });
});
