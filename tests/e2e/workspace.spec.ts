import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const password = "correct-horse-battery";
const uniqueSlug = (prefix: string) => `${prefix}-${randomUUID().slice(0, 8)}`;

async function signUp(page: Page, name = "Ada Lovelace") {
  const email = `${randomUUID()}@e2e.example.com`;
  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/workspaces/new");
  return email;
}

async function createWorkspace(page: Page, name: string, slug: string) {
  await page.getByLabel("Workspace name").fill(name);
  await page.getByLabel("Workspace URL").fill(slug);
  await page.getByRole("button", { name: "Create workspace" }).click();
}

test("a new user signs up, creates a workspace and comes back to it", async ({ page }) => {
  const email = await signUp(page);
  const slug = uniqueSlug("acme");
  await createWorkspace(page, "Acme", slug);

  await expect(page.getByRole("heading", { name: "Acme", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Team", exact: true }).click();
  await expect(page.getByText("Your role here is owner.")).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(email) })).toContainText("Owner");

  await page.getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await page.waitForURL("**/sign-in");

  // Protected again, and signing in returns to the page that was asked for.
  await page.goto(`/w/${slug}`);
  await expect(page).toHaveURL(new RegExp("/sign-in\\?next="));
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Invalid email or password")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(new RegExp(`/w/${slug}$`));
});

test("the workspace URL follows the name, and a taken one is explained", async ({ page }) => {
  await signUp(page);
  await page.getByLabel("Workspace name").fill("Café Zürich");
  await expect(page.getByLabel("Workspace URL")).toHaveValue("cafe-zurich");

  const slug = uniqueSlug("taken");
  await createWorkspace(page, "First", slug);
  await expect(page.getByRole("heading", { name: "First", level: 1 })).toBeVisible();

  await page.goto("/workspaces/new");
  await createWorkspace(page, "Second", slug);
  await expect(page.getByText("This workspace URL is already taken.")).toBeVisible();
  await expect(page.getByLabel("Workspace URL")).toHaveAttribute("aria-invalid", "true");
});

test("switching workspaces and renaming one", async ({ page }) => {
  await signUp(page);
  await createWorkspace(page, "North", uniqueSlug("north"));
  await expect(page.getByRole("heading", { name: "North", level: 1 })).toBeVisible();

  await page.getByRole("button", { name: /Switch workspace/ }).click();
  await page.getByRole("menuitem", { name: "Create workspace" }).click();
  await createWorkspace(page, "South", uniqueSlug("south"));
  await expect(page.getByRole("heading", { name: "South", level: 1 })).toBeVisible();

  await page.getByRole("button", { name: /Switch workspace/ }).click();
  await page.getByRole("menuitem", { name: "North" }).click();
  await expect(page.getByRole("heading", { name: "North", level: 1 })).toBeVisible();

  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Workspace name").fill("Northwind");
  await page.getByRole("button", { name: "Save workspace" }).click();
  await expect(page.getByRole("button", { name: "Switch workspace, current: Northwind" })).toBeVisible();
});

test("someone else's workspace is a 404", async ({ browser }) => {
  const owner = await (await browser.newContext()).newPage();
  await signUp(owner);
  const slug = uniqueSlug("private");
  await createWorkspace(owner, "Private Co", slug);
  await expect(owner.getByRole("heading", { name: "Private Co", level: 1 })).toBeVisible();

  const outsider = await (await browser.newContext()).newPage();
  await signUp(outsider, "Eve");
  for (const path of ["", "/contacts", "/companies", "/deals", "/deals/new", "/members", "/settings"].map((path) => `/w/${slug}${path}`)) {
    const response = await outsider.goto(path);
    expect(response?.status()).toBe(404);
    await expect(outsider.getByRole("heading", { name: "Page not found" })).toBeVisible();
    expect(await outsider.content()).not.toContain("Private Co");
  }
});

test("signed-out visitors are redirected, never to another site", async ({ page, request }) => {
  for (const path of ["/", "/workspaces/new", "/w/anything", "/w/anything/settings", "/w/anything/contacts", "/w/anything/deals"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toContain("/sign-in?next=");
  }

  await signUp(page);
  await page.goto("/sign-in?next=https://evil.example");
  await expect(page).toHaveURL(/localhost:3210\/workspaces\/new$/);
});

test("the eye button shows and hides the password without submitting", async ({ page }) => {
  await page.goto("/sign-in");
  const field = page.getByLabel("Password", { exact: true });
  await field.fill(password);
  await expect(field).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(field).toHaveAttribute("type", "text");
  await expect(field).toHaveValue(password);
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(field).toHaveAttribute("type", "password");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("a deal goes from new company to won", async ({ page }) => {
  await signUp(page);
  await createWorkspace(page, "Sales Co", uniqueSlug("sales"));
  await expect(page.getByRole("heading", { name: "Sales Co", level: 1 })).toBeVisible();

  await page.getByRole("link", { name: "Companies", exact: true }).click();
  await page.getByRole("link", { name: "Add company" }).first().click();
  await page.getByLabel("Name", { exact: true }).fill("Globex");
  await page.getByLabel("Website").fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Add company" }).click();
  await expect(page.getByText("Enter a web address, such as example.com.")).toBeVisible();
  // A refused save keeps what was typed.
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Globex");
  await page.getByLabel("Website").fill("globex.example.com");
  await page.getByRole("button", { name: "Add company" }).click();
  await expect(page.getByRole("heading", { name: "Globex", level: 1 })).toBeVisible();

  // Started from the company, so the company is already chosen.
  await page.getByRole("link", { name: "Add contact" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Hank Scorpio");
  await page.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByRole("heading", { name: "Hank Scorpio", level: 1 })).toBeVisible();
  await page.getByLabel("New note").fill("Wants a demo.");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Wants a demo." })).toBeVisible();

  await page.getByRole("link", { name: "Add deal" }).click();
  await page.getByLabel("Deal name").fill("Annual plan");
  await page.getByLabel("Value").fill("1200.50");
  await page.getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByRole("heading", { name: "Annual plan", level: 1 })).toBeVisible();

  await page.getByRole("link", { name: "Deals", exact: true }).click();
  // The page we are leaving also lists "Annual plan", so wait for the board before dragging.
  await expect(page.getByRole("heading", { name: "Deals", level: 1 })).toBeVisible();
  const column = (name: string) => page.getByRole("region", { name, exact: true });
  const card = page.getByRole("listitem").filter({ hasText: "Annual plan" });
  await card.dragTo(column("Proposal"));
  await expect(column("Proposal").getByText("Annual plan")).toBeVisible();
  await expect(page.getByText("Moved to Proposal")).toBeVisible();

  await page.getByRole("button", { name: "Move Annual plan" }).click();
  await page.getByRole("menuitem", { name: "Won" }).click();
  await expect(page.getByText("Moved to Won")).toBeVisible();
  await page.reload();
  await expect(column("Won").getByRole("button", { name: "Reopen Annual plan" })).toBeVisible();

  // On a phone the board scrolls inside itself. The page must not move sideways.
  await page.setViewportSize({ width: 375, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
  await page.setViewportSize({ width: 1280, height: 720 });

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByRole("link", { name: /Won this month/ })).toContainText("NPR 1,200.50");
  await expect(page.getByText(/moved Annual plan from Proposal to Won/)).toBeVisible();
});

test("text typed before the page has finished loading is kept", async ({ page }) => {
  await signUp(page);
  await page.waitForURL("**/workspaces/new");
  let release = () => {};
  const loaded = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/*.js*", async (route) => {
    await loaded;
    await route.continue();
  });
  await page.reload({ waitUntil: "commit" });
  await page.getByLabel("Workspace name").fill("Early Co");
  release();
  await expect(page.getByLabel("Workspace URL")).toHaveValue("early-co");
  await expect(page.getByLabel("Workspace name")).toHaveValue("Early Co");
});
