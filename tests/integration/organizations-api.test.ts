import { beforeAll, describe, expect, test } from "vitest";
import { GET as getOrganization, PATCH as patchOrganization } from "@/app/api/organizations/[slug]/route";
import { GET as getMembers } from "@/app/api/organizations/[slug]/members/route";
import { GET as listOrganizations, POST as postOrganization } from "@/app/api/organizations/route";
import { addMember, apiRequest, createUser, createWorkspace, uniqueSlug, withSlug } from "../support/factories";

type User = Awaited<ReturnType<typeof createUser>>;

describe("without a session", () => {
  test.each([
    ["GET /organizations", () => listOrganizations(apiRequest("GET"))],
    ["POST /organizations", () => postOrganization(apiRequest("POST", { body: {} }))],
    ["GET /organizations/:slug", () => getOrganization(apiRequest("GET"), withSlug("acme"))],
    ["PATCH /organizations/:slug", () => patchOrganization(apiRequest("PATCH", { body: {} }), withSlug("acme"))],
    ["GET /organizations/:slug/members", () => getMembers(apiRequest("GET"), withSlug("acme"))],
  ])("%s answers 401", async (_name, call) => {
    expect((await call()).status).toBe(401);
  });

  test("a forged cookie answers 401", async () => {
    const cookie = "better-auth.session_token=forged.signature";
    expect((await listOrganizations(apiRequest("GET", { cookie }))).status).toBe(401);
  });
});

describe("creating a workspace", () => {
  let user: User;
  beforeAll(async () => {
    user = await createUser();
  });

  test("makes the creator its owner", async () => {
    const slug = uniqueSlug();
    const response = await postOrganization(apiRequest("POST", { cookie: user.cookie, body: { name: " Acme ", slug } }));
    expect(response.status).toBe(201);
    expect((await response.json()).data).toMatchObject({ name: "Acme", slug });

    const own = await getOrganization(apiRequest("GET", { cookie: user.cookie }), withSlug(slug));
    expect((await own.json()).data).toMatchObject({ slug, role: "owner" });
  });

  test("sent twice, creates one workspace and answers 409 to the repeat", async () => {
    const body = { name: "Acme", slug: uniqueSlug() };
    const send = () => postOrganization(apiRequest("POST", { cookie: user.cookie, body }));
    const responses = await Promise.all([send(), send()]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    const conflict = responses.find((response) => response.status === 409)!;
    expect((await conflict.json()).error.fieldErrors.slug).toHaveLength(1);

    const list = await listOrganizations(apiRequest("GET", { cookie: user.cookie }));
    const matches = (await list.json()).data.filter((item: { slug: string }) => item.slug === body.slug);
    expect(matches).toHaveLength(1);
  });

  test("invalid input answers 422 and names the fields", async () => {
    const response = await postOrganization(
      apiRequest("POST", { cookie: user.cookie, body: { name: "", slug: "Not Valid" } }),
    );
    expect(response.status).toBe(422);
    expect(Object.keys((await response.json()).error.fieldErrors).sort()).toEqual(["name", "slug"]);
  });

  test("a form content type answers 415", async () => {
    const response = await postOrganization(
      apiRequest("POST", { cookie: user.cookie, body: {}, contentType: "text/plain" }),
    );
    expect(response.status).toBe(415);
  });
});

describe("tenant isolation", () => {
  let alice: User;
  let bob: User;
  let aliceSlug: string;
  let bobSlug: string;

  beforeAll(async () => {
    [alice, bob] = await Promise.all([createUser("Alice"), createUser("Bob")]);
    aliceSlug = (await createWorkspace(alice.id, uniqueSlug("alice"))).slug;
    bobSlug = (await createWorkspace(bob.id, uniqueSlug("bob"))).slug;
  });

  test("an outsider can't read, list members of, or rename a workspace", async () => {
    const outsider = { cookie: bob.cookie };
    const responses = await Promise.all([
      getOrganization(apiRequest("GET", outsider), withSlug(aliceSlug)),
      getMembers(apiRequest("GET", outsider), withSlug(aliceSlug)),
      patchOrganization(apiRequest("PATCH", { ...outsider, body: { name: "Taken over" } }), withSlug(aliceSlug)),
    ]);
    expect(responses.map((response) => response.status)).toEqual([404, 404, 404]);

    const own = await getOrganization(apiRequest("GET", { cookie: alice.cookie }), withSlug(aliceSlug));
    expect((await own.json()).data.name).toBe("Acme");
  });

  test("the answer is identical for a workspace that doesn't exist", async () => {
    const request = () => apiRequest("GET", { cookie: bob.cookie });
    const hidden = await getOrganization(request(), withSlug(aliceSlug));
    const missing = await getOrganization(request(), withSlug(uniqueSlug("missing")));
    expect(hidden.status).toBe(missing.status);
    expect(await hidden.text()).toBe(await missing.text());
  });

  test("each user's list holds only their own workspaces", async () => {
    const response = await listOrganizations(apiRequest("GET", { cookie: bob.cookie }));
    const slugs = (await response.json()).data.map((item: { slug: string }) => item.slug);
    expect(slugs).toEqual([bobSlug]);
  });
});

describe("roles", () => {
  test.each([
    ["owner", 200],
    ["admin", 200],
    ["member", 403],
  ] as const)("%s renaming the workspace gets %i", async (role, status) => {
    const owner = await createUser();
    const workspace = await createWorkspace(owner.id);
    let actor = owner;
    if (role !== "owner") {
      actor = await createUser();
      await addMember(workspace.id, actor.id, role);
    }

    const response = await patchOrganization(
      apiRequest("PATCH", { cookie: actor.cookie, body: { name: "Renamed" } }),
      withSlug(workspace.slug),
    );
    expect(response.status).toBe(status);

    const current = await getOrganization(apiRequest("GET", { cookie: owner.cookie }), withSlug(workspace.slug));
    expect((await current.json()).data.name).toBe(status === 200 ? "Renamed" : "Acme");
  });

  test("a role in one workspace gives nothing in another", async () => {
    const [owner, other] = await Promise.all([createUser(), createUser()]);
    const workspace = await createWorkspace(owner.id);
    await createWorkspace(other.id); // `other` is an owner, but only here.
    await addMember(workspace.id, other.id, "member");

    const response = await patchOrganization(
      apiRequest("PATCH", { cookie: other.cookie, body: { name: "Renamed" } }),
      withSlug(workspace.slug),
    );
    expect(response.status).toBe(403);
  });
});
