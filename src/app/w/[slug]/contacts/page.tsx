import { ContactIcon, PlusIcon, SearchXIcon, UploadIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DataTable, WIDE_ONLY } from "@/components/data-table";
import { FilterSelect, ListFilters } from "@/components/list-filters";
import { Pagination } from "@/components/list-controls";
import { Avatar, EmptyState, linkClass, PageHeader } from "@/components/page";
import { linkButton } from "@/components/link-button";
import { capitalize, formatDate } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { parseFilters } from "@/lib/page";
import { cn } from "@/lib/utils";
import { contactListSchema, LEAD_SOURCES } from "@/modules/contacts/schemas";
import { TagList } from "@/modules/contacts/components/tag-list";
import { listContacts, listTags } from "@/modules/contacts/service";
import { can } from "@/modules/organizations/permissions";
import { ExportLink } from "@/modules/transfer/components/export-link";
import { requireWorkspace } from "@/modules/organizations/context";

export const metadata: Metadata = { title: "Contacts" };

export default async function ContactsPage({ params, searchParams }: PageProps<"/w/[slug]/contacts">) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const filters = parseFilters(contactListSchema, await searchParams);
  const [{ items, nextCursor }, tags] = await Promise.all([listContacts(context, filters), listTags(context)]);
  const basePath = `/w/${slug}/contacts`;
  const filtered = Boolean(filters.q || filters.source || filters.tag || filters.archived);
  const add = <Link href={`${basePath}/new`} className={linkButton()}><PlusIcon />Add contact</Link>;

  return (
    <>
      <PageHeader title="Contacts" description="The people you sell to." actions={
          <>
            <Link href={`${basePath}/import`} className={linkButton({ variant: "outline" })}><UploadIcon />Import</Link>
            {can(context.role, "records:export") && <ExportLink slug={slug} type="contacts" />}
            {add}
          </>
        } />
      <ListFilters basePath={basePath} searchLabel="Search name, email, phone or company" q={filters.q} archived={filters.archived} filtered={filtered}>
        <FilterSelect name="source" label="Lead source" value={filters.source} options={[{ value: "", label: "Any source" }, ...LEAD_SOURCES.map((value) => ({ value, label: capitalize(value) }))]} />
        {tags.length > 0 && (
          <FilterSelect name="tag" label="Tag" value={filters.tag} options={[{ value: "", label: "Any tag" }, ...tags.map((tag) => ({ value: tag, label: tag }))]} />
        )}
      </ListFilters>
      {items.length ? (
        <DataTable caption="Contacts, newest first" columns={["Name", { label: "Email and phone", className: WIDE_ONLY }, "Company", { label: "Tags", className: "max-sm:hidden" }, { label: "Source", className: WIDE_ONLY }, { label: "Added", className: WIDE_ONLY }]}>
          {items.map((contact) => (
            <tr key={contact.id}>
              <td className="relative">
                <span className="flex items-center gap-3">
                  <Avatar name={contact.name} />
                  <span className="min-w-0">
                    <Link href={`${basePath}/${contact.id}`} className={cn(linkClass, "after:absolute after:inset-0")}>{contact.name}</Link>
                    {contact.jobTitle && <span className="block text-xs text-muted-foreground">{contact.jobTitle}</span>}
                  </span>
                </span>
              </td>
              <td className={cn(WIDE_ONLY, "text-muted-foreground")}>
                {contact.email ?? (contact.phone ? "" : "–")}
                {contact.phone && <span className="block text-xs tabular-nums">{formatPhone(contact.phone)}</span>}
              </td>
              <td>
                {contact.companyId ? (
                  <Link href={`/w/${slug}/companies/${contact.companyId}`} className="underline-offset-4 hover:underline">{contact.companyName}</Link>
                ) : "–"}
              </td>
              <td className="max-sm:hidden">{contact.tags.length ? <TagList slug={slug} tags={contact.tags} /> : "–"}</td>
              <td className={cn(WIDE_ONLY, "text-muted-foreground")}>{contact.leadSource ? capitalize(contact.leadSource) : "–"}</td>
              <td className={cn(WIDE_ONLY, "whitespace-nowrap text-muted-foreground")}>{formatDate(contact.createdAt)}</td>
            </tr>
          ))}
        </DataTable>
      ) : filtered ? (
        <EmptyState icon={SearchXIcon} title="No contacts match">Try a different search, or clear the filters.</EmptyState>
      ) : (
        <EmptyState icon={ContactIcon} title="No contacts yet" action={add}>Add the first person your team is talking to.</EmptyState>
      )}
      <Pagination basePath={basePath} params={{ q: filters.q, source: filters.source, tag: filters.tag, archived: filters.archived, cursor: filters.cursor }} nextCursor={nextCursor} />
    </>
  );
}
