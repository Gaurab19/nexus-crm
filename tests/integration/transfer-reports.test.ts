import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import * as exportRoute from "@/app/api/organizations/[slug]/export/[type]/route";
import * as importRoute from "@/app/api/organizations/[slug]/contacts/import/route";
import * as organizationRoute from "@/app/api/organizations/[slug]/route";
import { db } from "@/db";
import { deals } from "@/db/schema";
import { parseCsv } from "@/lib/csv";
import { listActivities } from "@/modules/activities/service";
import { createCompany, listCompanies } from "@/modules/companies/service";
import { addNote, createContact, listContacts, listNotes } from "@/modules/contacts/service";
import { createDeal, getDeal, listStages, moveDeal, reopenDeal } from "@/modules/deals/service";
import { resolveWorkspace } from "@/modules/organizations/context";
import { getReport, monthsUntil } from "@/modules/reports/service";
import { search } from "@/modules/search/service";
import { exportCsv } from "@/modules/transfer/export";
import { importContacts } from "@/modules/transfer/import";
import { addMember, apiRequest, createUser, createWorkspace, withSlug } from "../support/factories";

async function setUp() {
  const user = await createUser();
  const workspace = await createWorkspace(user.id);
  return { user, workspace, context: await resolveWorkspace(user.id, workspace.slug) };
}
type Context = Awaited<ReturnType<typeof setUp>>["context"];

const CSV = [
  "Full name,Email,Mobile,Company,Lead source,Tags,Ignored",
  'Sita Rai,sita@example.com,9812345678,Everest Foods,Referral,"vip, partner",x',
  "Hari Thapa,HARI@example.com,+977 984-1234567,everest foods,,,",
  "Bad Phone,bad@example.com,12345,,,,",
  "Sita Again,SITA@example.com,,,,,",
  "No Email,,,,,,",
].join("\n");

describe("importing contacts", () => {
  test("a check saves nothing, then the import adds the valid rows once", async () => {
    const { context } = await setUp();
    const input = { csv: CSV, importId: randomUUID() };
    const expected = { added: 3, duplicates: 1, newCompanies: 1, problems: [{ row: 4, message: expect.stringContaining("10-digit") }] };
    expect(await importContacts(context, { ...input, dryRun: true })).toEqual(expected);
    expect((await listContacts(context, {})).items).toEqual([]);

    expect(await importContacts(context, { ...input, dryRun: false })).toEqual(expected);
    // A lost reply and a second press of the button. "No Email" has nothing to recognise it by except the import itself.
    expect((await importContacts(context, { ...input, dryRun: false })).added).toBe(0);

    const { items } = await listContacts(context, {});
    expect(items.map(({ name }) => name).sort()).toEqual(["Hari Thapa", "No Email", "Sita Rai"]);
    expect(items.find(({ name }) => name === "Sita Rai")).toMatchObject({ phone: "+9779812345678", companyName: "Everest Foods", leadSource: "referral", tags: ["partner", "vip"] });
    expect((await listCompanies(context, {})).items).toHaveLength(1);
  });

  test("another workspace's company and emails aren't used", async () => {
    const [acme, globex] = await Promise.all([setUp(), setUp()]);
    const foreign = await createCompany(globex.context, { name: "Everest Foods" });
    await createContact(globex.context, { name: "Sita", email: "sita@example.com" });
    expect(await importContacts(acme.context, { csv: CSV, importId: randomUUID(), dryRun: false })).toMatchObject({ added: 3, newCompanies: 1 });
    expect((await listContacts(globex.context, { companyId: foreign.id })).items).toEqual([]);
  });

  test("explains a file it can't use, and refuses outsiders", async () => {
    const [acme, outsider] = await Promise.all([setUp(), createUser()]);
    const send = (cookie: string, csv: string) => importRoute.POST(apiRequest("POST", { cookie, body: { csv, importId: randomUUID(), dryRun: false } }), withSlug(acme.workspace.slug));
    for (const csv of ["", "Email\na@example.com", "Name", `Name\n${"x\n".repeat(1001)}`]) expect((await send(acme.user.cookie, csv)).status).toBe(422);
    expect((await send(outsider.cookie, CSV)).status).toBe(404);
  });
});

describe("exporting", () => {
  test("only owners and admins can, and outsiders learn nothing", async () => {
    const { workspace, user } = await setUp();
    const [admin, member, outsider] = await Promise.all([createUser(), createUser(), createUser()]);
    await Promise.all([addMember(workspace.id, admin.id, "admin"), addMember(workspace.id, member.id, "member")]);
    const get = async (cookie: string, type = "contacts") =>
      (await exportRoute.GET(apiRequest("GET", { cookie }), { params: Promise.resolve({ slug: workspace.slug, type }) })).status;
    expect(await Promise.all([get(user.cookie), get(admin.cookie), get(member.cookie), get(outsider.cookie), get(user.cookie, "users")])).toEqual([200, 200, 403, 404, 404]);
  });

  test("holds this workspace's records only, safe to open, and can be imported again", async () => {
    const [acme, globex, empty] = await Promise.all([setUp(), setUp(), setUp()]);
    await createContact(globex.context, { name: "Foreign Person" });
    await createContact(acme.context, { name: '=HYPERLINK("http://evil.example")', phone: "+9779812345678", tags: ["a", "b"] });
    await createDeal(acme.context, { name: "Deal", value: 120050, currency: "NPR" });

    const csv = await exportCsv(acme.context, "contacts");
    expect(csv).not.toContain("Foreign Person");
    expect(parseCsv(csv)[1].slice(0, 3)).toEqual([`'=HYPERLINK("http://evil.example")`, "", "+977 9812345678"]);
    expect(parseCsv(await exportCsv(acme.context, "deals"))[1].slice(0, 4)).toEqual(["Deal", "1200.50", "NPR", "Qualified"]);

    await importContacts(empty.context, { csv, importId: randomUUID(), dryRun: false });
    expect((await listContacts(empty.context, {})).items).toMatchObject([{ name: '=HYPERLINK("http://evil.example")', phone: "+9779812345678", tags: ["a", "b"] }]);
  });
});

async function closeDeal(context: Context, kind: "won" | "lost", value: number, extra: { lostReason?: string; currency?: "NPR" | "USD"; ownerUserId?: string } = {}) {
  const stages = await listStages(context);
  const { lostReason, currency = "NPR", ownerUserId } = extra;
  const deal = await createDeal(context, { name: `${kind} ${value}`, value, currency, ownerUserId });
  await moveDeal(context, deal.id, { fromStageId: stages[0].id, toStageId: stages.find((stage) => stage.kind === kind)!.id, lostReason });
  return deal;
}

describe("reports", () => {
  test("add up one currency, in the period, for this workspace", async () => {
    const [{ context, user }, globex] = await Promise.all([setUp(), setUp()]);
    await closeDeal(globex.context, "won", 999);
    await closeDeal(context, "won", 1000, { ownerUserId: user.id });
    await closeDeal(context, "won", 3000);
    await closeDeal(context, "won", 77, { currency: "USD" });
    await closeDeal(context, "lost", 500, { lostReason: "No budget", ownerUserId: user.id });
    await closeDeal(context, "lost", 500);
    const old = await closeDeal(context, "won", 50_000);
    await db.update(deals).set({ closedAt: new Date("2020-01-01") }).where(eq(deals.id, old.id));
    await createDeal(context, { name: "Open", value: 250, currency: "NPR", ownerUserId: user.id });
    const contact = await createContact(context, { name: "Sita" });
    await addNote(context, contact.id, "Talked", "call");
    await addNote(context, contact.id, "Just a note");
    // The same person's calls in their other workspace don't count here.
    const second = await createWorkspace(user.id);
    const other = await resolveWorkspace(user.id, second.slug);
    await addNote(other, (await createContact(other, { name: "Elsewhere" })).id, "Talked", "call");

    const report = await getReport(context, {});
    expect(report).toMatchObject({ currency: "NPR", currencies: ["NPR", "USD"], wonMinor: 4000, wonDeals: 2, lostDeals: 2, winRate: 0.5, averageMinor: 2000 });
    expect(report.months).toHaveLength(6);
    expect(report.months.at(-1)).toMatchObject({ minor: 4000, deals: 2 });
    expect(report.people.find(({ userId }) => userId === user.id)).toMatchObject({ won: { minor: 1000, deals: 1 }, lost: 1, openMinor: 250, logged: 1 });
    expect(report.people.find(({ userId }) => userId === null)).toMatchObject({ won: { minor: 3000 }, lost: 1 });
    expect(report.reasons).toEqual(expect.arrayContaining([{ reason: "No budget", deals: 1 }, { reason: "No reason given", deals: 1 }]));
    expect((await getReport(context, { currency: "USD" })).wonMinor).toBe(77);
  });

  test("months cross the end of a year", () => {
    expect(monthsUntil(new Date("2027-01-31T12:00:00Z"), 3)).toEqual(["2026-11", "2026-12", "2027-01"]);
  });

  test("reopening a lost deal forgets the reason", async () => {
    const { context } = await setUp();
    const { id } = await closeDeal(context, "lost", 1, { lostReason: "Bad timing" });
    expect((await getDeal(context, id)).lostReason).toBe("Bad timing");
    await reopenDeal(context, id);
    expect((await getDeal(context, id)).lostReason).toBeNull();
  });
});

test("calls are logged with their kind", async () => {
  const { context } = await setUp();
  const { id } = await createContact(context, { name: "Sita", phone: "+9779812345678" });
  await addNote(context, id, "Agreed a price", "call");
  expect((await listNotes(context, id))[0]).toMatchObject({ kind: "call", body: "Agreed a price" });
  expect((await listActivities(context, { contactId: id }))[0]).toMatchObject({ type: "note_added", payload: { kind: "call" } });
  expect((await search(context, "981-234")).contacts).toHaveLength(1);
});

test("a workspace starts in NPR, and only owners and admins can change that", async () => {
  const { user, workspace, context } = await setUp();
  expect(context.organization.currency).toBe("NPR");
  const member = await createUser();
  await addMember(workspace.id, member.id, "member");
  const patch = async (cookie: string, body: object) => (await organizationRoute.PATCH(apiRequest("PATCH", { cookie, body }), withSlug(workspace.slug))).status;
  expect(await patch(member.cookie, { currency: "USD" })).toBe(403);
  expect(await patch(user.cookie, { currency: "XYZ" })).toBe(422);
  expect(await patch(user.cookie, {})).toBe(422);
  expect(await patch(user.cookie, { currency: "USD" })).toBe(200);
  expect((await resolveWorkspace(user.id, workspace.slug)).organization).toMatchObject({ currency: "USD", name: "Acme" });
});
