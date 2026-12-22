import "server-only";
import { toOptions } from "@/lib/page";
import { listCompanyOptions } from "@/modules/companies/service";
import { listContactOptions } from "@/modules/contacts/service";
import type { WorkspaceContext } from "@/modules/organizations/context";
import { listMembers } from "@/modules/organizations/service";
import type { getDeal } from "./service";

export async function loadDealFormOptions(context: WorkspaceContext, deal?: Awaited<ReturnType<typeof getDeal>>) {
  const [contacts, companies, members] = await Promise.all([
    listContactOptions(context),
    listCompanyOptions(context),
    listMembers(context),
  ]);
  return {
    contacts: toOptions(contacts, deal && { id: deal.contactId, name: deal.contactName }),
    companies: toOptions(companies, deal && { id: deal.companyId, name: deal.companyName }),
    members: members.map(({ userId, name }) => ({ value: userId, label: name })),
  };
}
