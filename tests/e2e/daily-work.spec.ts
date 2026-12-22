import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";

async function startWorkspace(page: Page) {
  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill("Dawa Daily");
  await page.getByLabel("Email").fill(`${randomUUID()}@e2e.example.com`);
  await page.getByLabel("Password", { exact: true }).fill("correct-horse-battery");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/workspaces/new");
  const slug = `daily-${randomUUID().slice(0, 8)}`;
  await page.request.post("/api/organizations", { data: { name: "Daily Co", slug } });
  return slug;
}

test("a phone number needs ten digits, and a pasted one fills in its country", async ({ page }) => {
  const slug = await startWorkspace(page);
  await page.goto(`/w/${slug}/contacts/new`);
  await expect(page.getByLabel("Country code")).toHaveValue("+977");
  await page.getByLabel("Name", { exact: true }).fill("Sita Rai");
  await page.getByLabel("Phone").fill("98123");
  await page.getByLabel("Job title").focus();
  await expect(page.getByText("Enter 10 digits. This has 5.")).toBeVisible();
  await page.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByText("Check the highlighted fields.")).toBeVisible();

  await page.getByLabel("Phone").fill("+91 98765-43210");
  await expect(page.getByLabel("Country code")).toHaveValue("+91");
  await expect(page.getByLabel("Phone")).toHaveValue("9876543210");
  await page.getByLabel("Country code").selectOption("+977");
  await page.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByRole("link", { name: "+977 9876543210" })).toBeVisible();
  await expect(page.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", "https://wa.me/9779876543210");

  await page.getByText("Call", { exact: true }).last().click();
  await page.getByLabel("New call").fill("Wants a demo on Sunday.");
  await page.getByRole("button", { name: "Log call" }).click();
  await expect(page.getByText(/logged a call with Sita Rai/)).toBeVisible();

  // Clearing the number is allowed.
  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Phone").fill("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "Sita Rai", level: 1, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "WhatsApp" })).toBeHidden();
});

test("an older phone number stays until someone changes it", async ({ page }) => {
  const slug = await startWorkspace(page);
  const created = await page.request.post(`/api/organizations/${slug}/contacts`, { data: { name: "Old Entry" } });
  const { id } = (await created.json()).data;
  // The API refuses this number now, so put it where an earlier version would have left it.
  const client = new Client(process.env.E2E_DATABASE_URL ?? "postgres://nexus:nexus@localhost:5433/nexus_e2e");
  await client.connect();
  await client.query("update contacts set phone = '01-4412345' where id = $1", [id]);
  await client.end();

  await page.goto(`/w/${slug}/contacts/${id}/edit`);
  await expect(page.getByText(/stays as it is until you change it/)).toBeVisible();
  await page.getByLabel("Job title").fill("Buyer");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("link", { name: "01-4412345" })).toBeVisible();
  await expect(page.getByText("Buyer")).toBeVisible();

  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Phone").fill("9841234567");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("link", { name: "+977 9841234567" })).toBeVisible();
});

test("contacts come in from a file and go out again", async ({ page }) => {
  const slug = await startWorkspace(page);
  await page.goto(`/w/${slug}/contacts`);
  await page.getByRole("link", { name: "Import" }).click();
  const csv = "Name,Email,Phone,Company\nHari Thapa,hari@example.com,9841234567,Everest Foods\nBad Row,bad@example.com,123,\n";
  await page.getByLabel("CSV file").setInputFiles({ name: "people.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByText("1 contact ready to add. 1 new company will be created.")).toBeVisible();
  await expect(page.getByText(/Row 3: Enter a 10-digit phone number/)).toBeVisible();
  await page.getByRole("button", { name: "Import 1 contact" }).click();
  await expect(page.getByText("1 contact added.")).toBeVisible();
  await page.getByRole("link", { name: "See contacts" }).click();
  await expect(page.getByRole("link", { name: "Hari Thapa" })).toBeVisible();

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Export" }).click()]);
  expect(download.suggestedFilename()).toBe(`${slug}-contacts.csv`);
  expect(await readFile(await download.path(), "utf8")).toContain("Hari Thapa,hari@example.com,+977 9841234567");
});

test("losing a deal asks why, and the report shows it", async ({ page }) => {
  const slug = await startWorkspace(page);
  await page.request.post(`/api/organizations/${slug}/sample-data`, { data: {} });
  await page.goto(`/w/${slug}/deals`);
  await page.getByRole("button", { name: "Move Order portal" }).click();
  await page.getByRole("menuitem", { name: "Lost" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("region", { name: "Qualified" }).getByText("Order portal")).toBeVisible();
  await page.getByRole("button", { name: "Move Order portal" }).click();
  await page.getByRole("menuitem", { name: "Lost" }).click();
  await page.getByText("No budget").click();
  await page.getByRole("button", { name: "Mark as lost" }).click();
  await expect(page.getByText("Moved to Lost")).toBeVisible();
  await page.getByRole("link", { name: "Order portal" }).click();
  await expect(page.getByText("This deal is lost. No budget.")).toBeVisible();

  await page.getByRole("link", { name: "Reports" }).click();
  await expect(page.getByRole("heading", { name: "Reports", level: 1 })).toBeVisible();
  await expect(page.getByText("1 won, 1 lost")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "No budget" })).toContainText("1");
  await page.getByLabel("Period").selectOption("12");
  await page.waitForURL("**/reports?months=12");
  await expect(page.getByRole("table", { name: "Value won per month" }).getByRole("row")).toHaveCount(13);
});

test("the app starts light, even on a computer set to dark", async ({ browser }) => {
  const page = await (await browser.newContext({ colorScheme: "dark" })).newPage();
  const slug = await startWorkspace(page);
  await page.goto(`/w/${slug}`);
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("menuitem", { name: "Dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});
