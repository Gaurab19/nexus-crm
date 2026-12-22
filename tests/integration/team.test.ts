import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import * as invitationsRoute from "@/app/api/organizations/[slug]/invitations/route";
import * as memberRoute from "@/app/api/organizations/[slug]/members/[userId]/route";
import { db } from "@/db";
import { deals, invitations, users } from "@/db/schema";
import { createDeal } from "@/modules/deals/service";
import { requireApiUser } from "@/modules/auth/session";
import { resolveWorkspace } from "@/modules/organizations/context";
import type { Role } from "@/modules/organizations/permissions";
import { listMembers } from "@/modules/organizations/service";
import { acceptInvitation, changeMemberRole, inviteMember, removeMember } from "@/modules/organizations/team-service";
import { outbox } from "../support/capture-email";
import { addMember, apiRequest, createUser, createWorkspace, withSlug } from "../support/factories";

async function setUp(...roles: Role[]) {
  const owner = await createUser("Owner");
  const workspace = await createWorkspace(owner.id);
  const others = await Promise.all(roles.map(async (role) => {
    const user = await createUser(role);
    await addMember(workspace.id, user.id, role);
    return user;
  }));
  const as = (user: { id: string }) => resolveWorkspace(user.id, workspace.slug);
  const current = (user: { cookie: string }) => requireApiUser(apiRequest("GET", { cookie: user.cookie }));
  return { owner, workspace, others, as, current };
}
type Setup = Awaited<ReturnType<typeof setUp>>;

async function invite({ owner, as, current }: Setup, email: string, role: "member" | "admin" = "member") {
  await inviteMember(await as(owner), await current(owner), { email, role });
  const message = outbox.findLast(({ to, subject }) => to === email && subject.startsWith("Join"))!;
  return /\/invite\/(\S+)/.exec(message.text)![1];
}

describe("invitations", () => {
  test("the invited person joins once, with the chosen role", async () => {
    const setup = await setUp();
    const guest = await createUser("Guest");
    const token = await invite(setup, guest.email, "admin");
    const user = await setup.current(guest);

    const results = await Promise.allSettled([acceptInvitation(user, token), acceptInvitation(user, token)]);
    expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    expect((await setup.as(guest)).role).toBe("admin");
    const [row] = await db.select().from(users).where(eq(users.id, guest.id));
    expect(row.emailVerified).toBe(true);
  });

  test("a link is useless to anyone else, when expired, and once replaced", async () => {
    const setup = await setUp();
    const [guest, thief] = await Promise.all([createUser(), createUser()]);
    const first = await invite(setup, guest.email);
    await expect(acceptInvitation(await setup.current(thief), first)).rejects.toMatchObject({ status: 404 });

    const second = await invite(setup, guest.email);
    await expect(acceptInvitation(await setup.current(guest), first)).rejects.toMatchObject({ status: 404 });
    await db.update(invitations).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(invitations.email, guest.email));
    await expect(acceptInvitation(await setup.current(guest), second)).rejects.toMatchObject({ status: 404 });
    await expect(setup.as(guest)).rejects.toMatchObject({ status: 404 });
  });

  test("the secret itself is never stored", async () => {
    const setup = await setUp();
    const guest = await createUser();
    const token = await invite(setup, guest.email);
    const [row] = await db.select().from(invitations).where(eq(invitations.email, guest.email));
    expect(JSON.stringify(row)).not.toContain(token);
  });

  test("admins can invite members but not admins, and members can't invite at all", async () => {
    const { workspace, others: [admin, member] } = await setUp("admin", "member");
    const send = (cookie: string, role: string) =>
      invitationsRoute.POST(apiRequest("POST", { cookie, body: { email: "new@example.com", role } }), withSlug(workspace.slug));
    expect((await send(admin.cookie, "admin")).status).toBe(403);
    expect((await send(admin.cookie, "member")).status).toBe(201);
    expect((await send(admin.cookie, "owner")).status).toBe(422);
    expect((await send(member.cookie, "member")).status).toBe(403);
    expect((await invitationsRoute.GET(apiRequest("GET", { cookie: member.cookie }), withSlug(workspace.slug))).status).toBe(403);
  });

  test("names can't inject HTML into the message", async () => {
    const setup = await setUp();
    const inviter = { ...(await setup.current(setup.owner)), name: "<img src=x>" };
    await inviteMember(await setup.as(setup.owner), inviter, { email: "html@example.com", role: "member" });
    expect(outbox.findLast(({ to }) => to === "html@example.com")!.html).not.toContain("<img");
  });
});

describe("managing members", () => {
  test("admins can remove members, but not admins or owners, and can't promote", async () => {
    const { owner, others: [admin, other, member], as } = await setUp("admin", "admin", "member");
    const context = await as(admin);
    const forbidden = { status: 403 };
    await expect(removeMember(context, owner.id)).rejects.toMatchObject(forbidden);
    await expect(removeMember(context, other.id)).rejects.toMatchObject(forbidden);
    await expect(changeMemberRole(context, member.id, "admin")).rejects.toMatchObject(forbidden);
    await expect(changeMemberRole(context, admin.id, "owner")).rejects.toMatchObject(forbidden);
    await removeMember(context, member.id);
    await expect(as(member)).rejects.toMatchObject({ status: 404 });
  });

  test("the last owner can't leave or step down", async () => {
    const { owner, as } = await setUp("admin");
    const context = await as(owner);
    await expect(removeMember(context, owner.id)).rejects.toMatchObject({ status: 409 });
    await expect(changeMemberRole(context, owner.id, "member")).rejects.toMatchObject({ status: 409 });
  });

  test("two owners removing each other at once leaves exactly one", async () => {
    const { owner, others: [second], as } = await setUp("owner");
    const [a, b] = await Promise.all([as(owner), as(second)]);
    const results = await Promise.allSettled([removeMember(a, second.id), removeMember(b, owner.id)]);
    expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    const survivor = results[0].status === "fulfilled" ? a : b;
    expect((await listMembers(survivor)).map(({ role }) => role)).toEqual(["owner"]);
  });

  test("removing someone keeps their deals, without an owner", async () => {
    const { owner, others: [member], as } = await setUp("member");
    const deal = await createDeal(await as(member), { name: "Kept", value: 1, currency: "USD", ownerUserId: member.id });
    await removeMember(await as(owner), member.id);
    const [row] = await db.select().from(deals).where(eq(deals.id, deal.id));
    expect(row).toMatchObject({ name: "Kept", ownerUserId: null });
  });

  test("an outsider gets 404", async () => {
    const { owner, workspace } = await setUp();
    const outsider = await createUser();
    const at = { params: Promise.resolve({ slug: workspace.slug, userId: owner.id }) };
    expect((await memberRoute.DELETE(apiRequest("DELETE", { cookie: outsider.cookie }), at)).status).toBe(404);
    expect((await memberRoute.PATCH(apiRequest("PATCH", { cookie: outsider.cookie, body: { role: "member" } }), at)).status).toBe(404);
  });
});
