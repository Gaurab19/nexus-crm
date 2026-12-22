import "server-only";
import { db } from "@/db";
import { toPage } from "@/db/search";
import { NotFoundError } from "@/lib/errors";
import { recordActivity } from "@/modules/activities/repository";
import { assertCan, type WorkspaceContext } from "@/modules/organizations/context";
import * as repository from "./repository";
import type { CompanyFilters, CreateCompanyInput, UpdateCompanyInput } from "./schemas";

export async function listCompanies(context: WorkspaceContext, filters: CompanyFilters) {
  assertCan(context, "records:read");
  return toPage(await repository.findCompanies(context.organization.id, filters));
}

export async function listCompanyOptions(context: WorkspaceContext) {
  assertCan(context, "records:read");
  return repository.findCompanyOptions(context.organization.id);
}

export async function getCompany(context: WorkspaceContext, id: string) {
  assertCan(context, "records:read");
  const company = await repository.findCompany(context.organization.id, id);
  if (!company) throw new NotFoundError();
  return company;
}

export async function createCompany(context: WorkspaceContext, input: CreateCompanyInput, idempotencyKey?: string) {
  assertCan(context, "records:write");
  return db.transaction(async (tx) => {
    const company = await repository.insertCompany(tx, context.organization.id, input, idempotencyKey);
    // Nothing inserted means this request was already handled, so return what it created.
    if (!company) return repository.findCompanyByKey(tx, context.organization.id, idempotencyKey!);
    await recordActivity(tx, context, "created", { companyId: company.id }, { subject: company.name });
    return company;
  });
}

export async function updateCompany(context: WorkspaceContext, id: string, input: UpdateCompanyInput) {
  assertCan(context, "records:write");
  return db.transaction(async (tx) => {
    const company = await repository.updateCompanyRow(tx, context.organization.id, id, input);
    if (!company) throw new NotFoundError();
    await recordActivity(tx, context, "updated", { companyId: id }, { subject: company.name });
    return company;
  });
}

export async function setCompanyArchived(context: WorkspaceContext, id: string, archived: boolean) {
  assertCan(context, "records:archive");
  return db.transaction(async (tx) => {
    const company = await repository.updateCompanyRow(tx, context.organization.id, id, {
      archivedAt: archived ? new Date() : null,
    });
    if (!company) throw new NotFoundError();
    await recordActivity(tx, context, archived ? "archived" : "restored", { companyId: id }, { subject: company.name });
    return company;
  });
}
