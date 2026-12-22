import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const password = "correct-horse-battery";
const newEmail = () => `${randomUUID()}@e2e.example.com`;

/** Waits for a real message in the local Mailpit inbox and returns the link inside it. */
async function linkFromEmail(page: Page, to: string, subject: string) {
  let link: string | undefined;
  await expect(async () => {
    const query = encodeURIComponent(`to:${to} subject:"${subject}"`);
    const { messages } = await (await page.request.get(`http://localhost:8025/api/v1/search?query=${query}`)).json();
    const message = await (await page.request.get(`http://localhost:8025/api/v1/message/${messages[0].ID}`)).json();
    link = /https?:\/\/\S+/.exec(message.Text)![0];
  }).toPass({ timeout: 10_000 });
  return link!;
}

async function fillSignUp(page: Page, name: string, email: string) {
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
}

test("an owner fills a workspace with samples and invites a colleague, who joins", async ({ page, browser }) => {
  await page.goto("/sign-up");
  await fillSignUp(page, "Olivia Owner", newEmail());
  await page.getByLabel("Workspace name").fill("Team Co");
  await page.getByLabel("Workspace URL").fill(`team-${randomUUID().slice(0, 8)}`);
  await page.getByRole("button", { name: "Create workspace" }).click();
  await page.getByRole("button", { name: "Add sample records" }).click();
  await expect(page.getByRole("link", { name: /^Contacts\s*4$/ })).toBeVisible();

  await page.getByRole("checkbox", { name: "Complete Send the revised quote" }).click();
  await expect(page.getByRole("checkbox", { name: "Complete Send the revised quote" })).toBeHidden();

  await page.getByRole("button", { name: /^Search/ }).click();
  await page.getByPlaceholder("Search contacts, companies and deals").fill("maya");
  await page.getByRole("option", { name: /Maya Okafor/ }).click();
  await expect(page.getByRole("heading", { name: "Maya Okafor", level: 1 })).toBeVisible();

  const colleague = newEmail();
  await page.getByRole("link", { name: "Team", exact: true }).click();
  await page.getByLabel("Email to invite").fill(colleague);
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByRole("list", { name: "Open invitations" })).toContainText(colleague);

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(await linkFromEmail(page, colleague, "Join Team Co"));
  await guest.getByRole("link", { name: "Create an account" }).click();
  await fillSignUp(guest, "Carl Colleague", colleague);
  await guest.getByRole("button", { name: "Join Team Co" }).click();
  await expect(guest.getByRole("heading", { name: "Team Co", level: 1, exact: true })).toBeVisible();
  await guest.getByRole("link", { name: "Team", exact: true }).click();
  await expect(guest.getByText("Invite someone")).toBeHidden();

  await page.reload();
  await page.getByRole("button", { name: "Remove Carl Colleague" }).click();
  await page.getByRole("button", { name: "Remove member" }).click();
  await expect(page.getByText("Carl Colleague was removed")).toBeVisible();
  await expect(page.getByRole("row", { name: /Carl Colleague/ })).toBeHidden();
  expect((await guest.reload())?.status()).toBe(404);
});

test("a forgotten password can be replaced once", async ({ page }) => {
  const email = newEmail();
  await page.goto("/sign-up");
  await fillSignUp(page, "Fran Forgetful", email);
  await page.waitForURL("**/workspaces/new");
  await page.context().clearCookies();

  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await page.waitForURL("**/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText(/If that address has an account/)).toBeVisible();

  const link = await linkFromEmail(page, email, "Reset your password");
  await page.goto(link);
  await page.getByLabel("New password").fill("a-brand-new-password");
  await page.getByRole("button", { name: "Change password" }).click();
  await page.getByRole("link", { name: "Sign in" }).click();
  await page.waitForURL("**/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("a-brand-new-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/workspaces/new");

  await page.goto(link);
  await expect(page.getByRole("heading", { name: "This link doesn't work" })).toBeVisible();
});

test("an owner confirms their email, edits the stages, moves a deal and promotes a member", async ({ page, browser }) => {
  const email = newEmail();
  await page.goto("/sign-up");
  await fillSignUp(page, "Edie Editor", email);
  await page.waitForURL("**/workspaces/new");
  const slug = `edit-${randomUUID().slice(0, 8)}`;
  await page.request.post("/api/organizations", { data: { name: "Edit Co", slug } });
  await page.request.post(`/api/organizations/${slug}/sample-data`, { data: {} });

  await page.goto(`/w/${slug}`);
  await expect(page.getByRole("button", { name: "Send confirmation email" })).toBeVisible();
  await page.goto(await linkFromEmail(page, email, "Confirm your email"));
  await page.goto(`/w/${slug}`);
  await expect(page.getByRole("heading", { name: "Edit Co", level: 1, exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send confirmation email" })).toBeHidden();

  await page.goto(`/w/${slug}/settings`);
  await page.getByRole("button", { name: "Add stage" }).click();
  await page.getByLabel("Stage 5").fill("Contract");
  await page.getByRole("button", { name: "Save stages" }).click();
  await expect(page.getByText("Stages saved")).toBeVisible();
  await page.getByRole("button", { name: "Remove Meeting" }).click();
  await page.getByRole("button", { name: "Save stages" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /deal/ })).toBeVisible();

  await page.getByRole("link", { name: "Deals", exact: true }).click();
  await page.getByRole("link", { name: "Fleet tracking rollout" }).click();
  await page.getByRole("button", { name: "Contract" }).click();
  await expect(page.getByRole("button", { name: "Contract" })).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "Mark as won" }).click();
  await expect(page.getByText("This deal is won.")).toBeVisible();

  const colleague = newEmail();
  await page.request.post(`/api/organizations/${slug}/invitations`, { data: { email: colleague, role: "member" } });
  const guest = await (await browser.newContext()).newPage();
  const invitation = await linkFromEmail(page, colleague, "Join Edit Co");
  // Someone signed in with another address is told so, and can't join.
  await page.goto(invitation);
  await expect(page.getByText(`this invitation is for ${colleague}`)).toBeVisible();
  await guest.goto(invitation);
  await guest.getByRole("link", { name: "Create an account" }).click();
  await fillSignUp(guest, "Paul Promoted", colleague);
  await guest.getByRole("button", { name: "Join Edit Co" }).click();
  await expect(guest.getByRole("heading", { name: "Edit Co", level: 1, exact: true })).toBeVisible();

  await page.goto(`/w/${slug}/members`);
  await page.getByLabel("Role of Paul Promoted").selectOption("admin");
  await expect(page.getByText("Paul Promoted is now an admin")).toBeVisible();
  await page.getByLabel("Role of Edie Editor").selectOption("member");
  await expect(page.getByText(/needs at least one owner/)).toBeVisible();
  await expect(page.getByLabel("Role of Edie Editor")).toHaveValue("owner");
});

test("filters apply at once and follow the URL, and a phone can reach every page", async ({ page }) => {
  await page.goto("/sign-up");
  await fillSignUp(page, "Fiona Filter", newEmail());
  await page.waitForURL("**/workspaces/new");
  const slug = `filter-${randomUUID().slice(0, 8)}`;
  await page.request.post("/api/organizations", { data: { name: "Filter Co", slug } });
  await page.request.post(`/api/organizations/${slug}/sample-data`, { data: {} });

  await page.goto(`/w/${slug}/contacts`);
  const rows = page.getByRole("table").getByRole("row");
  await expect(rows).toHaveCount(5);
  await page.getByLabel("Tag", { exact: true }).selectOption("Technical");
  await expect(rows).toHaveCount(2);
  await page.goBack();
  await expect(rows).toHaveCount(5);
  await expect(page.getByLabel("Tag", { exact: true })).toHaveValue("");

  // Following a tag's link has to update the filter too.
  await rows.getByRole("link", { name: "Technical" }).click();
  await expect(rows).toHaveCount(2);
  await expect(page.getByLabel("Tag", { exact: true })).toHaveValue("Technical");
  await page.getByRole("link", { name: "Clear" }).click();
  await expect(rows).toHaveCount(5);
  await page.getByLabel("Search name, email, phone or company").fill("maya");
  await page.keyboard.press("Enter");
  await expect(rows).toHaveCount(2);

  await page.setViewportSize({ width: 375, height: 800 });
  const navigation = page.getByRole("navigation", { name: "Workspace" });
  await expect(navigation.getByRole("link")).toHaveCount(5);
  await navigation.getByRole("link", { name: "Deals" }).click();
  await expect(page.getByRole("heading", { name: "Deals", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
});
