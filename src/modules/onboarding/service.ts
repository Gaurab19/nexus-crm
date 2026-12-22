import "server-only";
import { ConflictError } from "@/lib/errors";
import { createCompany } from "@/modules/companies/service";
import { addNote, createContact, listNotes } from "@/modules/contacts/service";
import { createDeal, getBoard, moveDeal } from "@/modules/deals/service";
import { getDashboard } from "@/modules/dashboard/service";
import { assertCan, type WorkspaceContext } from "@/modules/organizations/context";
import { createTask } from "@/modules/tasks/service";

/** Keys are unique per workspace, so fixed ones make a repeated or interrupted run continue instead of duplicating. */
const key = (group: number, index: number) => `00000000-0000-4000-800${group}-${String(index).padStart(12, "0")}`;
const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const COMPANIES = [
  { name: "Harbour Logistics", industry: "Transport", size: "201-1000", website: "https://harbour.example.com" },
  { name: "Lumen Clinics", industry: "Healthcare", size: "51-200", website: "https://lumen.example.com" },
  { name: "Fieldstone Foods", industry: "Food production", size: "11-50", website: "https://fieldstone.example.com" },
] as const;
const CONTACTS = [
  { name: "Maya Okafor", jobTitle: "Operations Director", email: "maya@harbour.example.com", company: 0, leadSource: "referral", tags: ["Decision maker"] },
  { name: "Tomas Lindqvist", jobTitle: "IT Manager", email: "tomas@harbour.example.com", company: 0, leadSource: "website", tags: ["Technical"] },
  { name: "Priya Raman", jobTitle: "Practice Manager", email: "priya@lumen.example.com", company: 1, leadSource: "event", tags: ["Decision maker"] },
  { name: "Jonas Weber", jobTitle: "Founder", email: "jonas@fieldstone.example.com", company: 2, leadSource: "outreach", tags: ["Decision maker", "Follow up"] },
] as const;
const DEALS = [
  { name: "Fleet tracking rollout", value: 4_800_000, company: 0, contact: 0, stage: 3, close: 14 },
  { name: "Driver app licences", value: 960_000, company: 0, contact: 1, stage: 1, close: 40 },
  { name: "Appointment reminders", value: 1_750_000, company: 1, contact: 2, stage: 2, close: 21 },
  { name: "Order portal", value: 620_000, company: 2, contact: 3, stage: 0, close: 60 },
  { name: "Setup workshop", value: 150_000, company: 1, contact: 2, stage: "won", close: 0 },
] as const;
const TASKS = [
  { title: "Send the revised quote", due: 0, priority: "high", contact: 0, deal: 0 },
  { title: "Book a product demo", due: 2, priority: "normal", contact: 2, deal: 2 },
  { title: "Follow up after the trade fair", due: -1, priority: "normal", contact: 3, deal: 3 },
] as const;

/** Fills an empty workspace with invented records to try things out on. */
export async function addSampleData(context: WorkspaceContext) {
  assertCan(context, "organization:update");
  const before = await getDashboard(context);
  if (before.contacts > CONTACTS.length || before.companies > COMPANIES.length) {
    throw new ConflictError("Sample records can only be added to an empty workspace.");
  }

  const companies = [];
  for (const [i, company] of COMPANIES.entries()) companies.push(await createCompany(context, company, key(1, i)));
  const contacts = [];
  for (const [i, { company, tags, ...contact }] of CONTACTS.entries()) {
    contacts.push(await createContact(context, { ...contact, tags: [...tags], companyId: companies[company].id }, key(2, i)));
  }
  const { stages } = await getBoard(context);
  const open = stages.filter(({ kind }) => kind === "open");
  const deals = [];
  for (const [i, { company, contact, stage, close, ...deal }] of DEALS.entries()) {
    const created = await createDeal(
      context,
      { ...deal, currency: context.organization.currency, companyId: companies[company].id, contactId: contacts[contact].id, ownerUserId: context.userId, expectedCloseOn: daysFromNow(close) },
      key(3, i),
    );
    const target = stage === "won" ? stages.find(({ kind }) => kind === "won")! : open[Math.min(stage, open.length - 1)];
    // A repeat finds the deal already moved, and leaves it where it is.
    if (created.stageId === open[0].id) await moveDeal(context, created.id, { fromStageId: created.stageId, toStageId: target.id });
    deals.push(created);
  }
  for (const [i, { due, contact, deal, ...task }] of TASKS.entries()) {
    await createTask(context, { ...task, dueOn: daysFromNow(due), assigneeUserId: context.userId, contactId: contacts[contact].id, dealId: deals[deal].id }, key(4, i));
  }
  if (!(await listNotes(context, contacts[0].id)).length) {
    await addNote(context, contacts[0].id, "Budget is approved for this quarter. She wants the quote split into two phases.", "call");
  }
}
