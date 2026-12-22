import { Building2Icon, PlusIcon, SearchXIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DataTable, WIDE_ONLY } from "@/components/data-table";
import { ListFilters } from "@/components/list-filters";
import { Pagination } from "@/components/list-controls";
import { Avatar, EmptyState, linkClass, PageHeader } from "@/components/page";
import { linkButton } from "@/components/link-button";
import { formatDate } from "@/lib/format";
import { parseFilters } from "@/lib/page";
import { cn } from "@/lib/utils";
import { companyListSchema } from "@/modules/companies/schemas";
import { listCompanies } from "@/modules/companies/service";
import { can } from "@/modules/organizations/permissions";
import { ExportLink } from "@/modules/transfer/components/export-link";
import { requireWorkspace } from "@/modules/organizations/context";

export const metadata: Metadata = { title: "Companies" };

export default async function CompaniesPage({ params, searchParams }: PageProps<"/w/[slug]/companies">) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const filters = parseFilters(companyListSchema, await searchParams);
  const { items, nextCursor } = await listCompanies(context, filters);
  const basePath = `/w/${slug}/companies`;
  const filtered = Boolean(filters.q || filters.archived);
  const add = <Link href={`${basePath}/new`} className={linkButton()}><PlusIcon />Add company</Link>;

  return (
    <>
      <PageHeader title="Companies" description="The organizations your contacts work for." actions={<>{can(context.role, "records:export") && <ExportLink slug={slug} type="companies" />}{add}</>} />
      <ListFilters basePath={basePath} searchLabel="Search name or industry" q={filters.q} archived={filters.archived} filtered={filtered} />
      {items.length ? (
        <DataTable caption="Companies, newest first" columns={["Name", { label: "Industry", className: "max-sm:hidden" }, { label: "Employees", className: WIDE_ONLY }, "Contacts", { label: "Added", className: WIDE_ONLY }]}>
          {items.map((company) => (
            <tr key={company.id}>
              <td className="relative">
                <span className="flex items-center gap-3">
                  <Avatar name={company.name} square />
                  <Link href={`${basePath}/${company.id}`} className={cn(linkClass, "after:absolute after:inset-0")}>{company.name}</Link>
                </span>
              </td>
              <td className="text-muted-foreground max-sm:hidden">{company.industry ?? "–"}</td>
              <td className={cn(WIDE_ONLY, "whitespace-nowrap text-muted-foreground")}>{company.size?.replace("-", "–") ?? "–"}</td>
              <td className="tabular-nums">{company.contactCount}</td>
              <td className={cn(WIDE_ONLY, "whitespace-nowrap text-muted-foreground")}>{formatDate(company.createdAt)}</td>
            </tr>
          ))}
        </DataTable>
      ) : filtered ? (
        <EmptyState icon={SearchXIcon} title="No companies match">Try a different search, or clear the filters.</EmptyState>
      ) : (
        <EmptyState icon={Building2Icon} title="No companies yet" action={add}>Add a company, then link contacts and deals to it.</EmptyState>
      )}
      <Pagination basePath={basePath} params={{ q: filters.q, archived: filters.archived, cursor: filters.cursor }} nextCursor={nextCursor} />
    </>
  );
}
