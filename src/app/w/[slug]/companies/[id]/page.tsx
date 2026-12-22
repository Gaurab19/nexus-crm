import { PencilIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArchiveButton } from "@/components/archive-button";
import { Avatar, Details, linkClass, PageHeader, Panel } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { linkButton } from "@/components/link-button";
import { formatDate } from "@/lib/format";
import { parseId } from "@/lib/http";
import { loadOr404 } from "@/lib/page";
import { ActivityFeed } from "@/modules/activities/components/activity-feed";
import { listActivities } from "@/modules/activities/service";
import { getCompany } from "@/modules/companies/service";
import { listContacts } from "@/modules/contacts/service";
import { DealList } from "@/modules/deals/components/deal-list";
import { listRelatedDeals } from "@/modules/deals/service";
import { requireWorkspace } from "@/modules/organizations/context";
import { can } from "@/modules/organizations/permissions";

export const metadata: Metadata = { title: "Company" };

export default async function CompanyPage({ params }: PageProps<"/w/[slug]/companies/[id]">) {
  const { slug, id } = await params;
  const context = await requireWorkspace(slug);
  const company = await loadOr404(async () => getCompany(context, parseId(id)));
  const [contacts, deals, activities] = await Promise.all([
    listContacts(context, { companyId: company.id }),
    listRelatedDeals(context, { companyId: company.id }),
    listActivities(context, { companyId: company.id }),
  ]);
  const query = { companyId: company.id };

  return (
    <>
      <PageHeader
        back={{ href: `/w/${slug}/companies`, label: "All companies" }}
        media={<Avatar name={company.name} square className="size-14 rounded-2xl text-lg" />}
        title={company.name}
        description={company.industry ?? undefined}
        actions={
          <>
            {company.archivedAt && <Badge variant="outline">Archived</Badge>}
            {can(context.role, "records:archive") && (
              <ArchiveButton endpoint={`/api/organizations/${slug}/companies/${company.id}`} archived={Boolean(company.archivedAt)} />
            )}
            <Link href={`/w/${slug}/companies/${company.id}/edit`} className={linkButton({ variant: "outline" })}><PencilIcon />Edit</Link>
          </>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Panel
            title="Contacts"
            action={<Link href={{ pathname: `/w/${slug}/contacts/new`, query }} className={linkButton({ variant: "ghost", size: "sm" })}>Add contact</Link>}
          >
            {contacts.items.length ? (
              <ul className="flex flex-col divide-y text-sm">
                {contacts.items.map((contact) => (
                  <li key={contact.id} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                    <Avatar name={contact.name} />
                    <Link href={`/w/${slug}/contacts/${contact.id}`} className={linkClass}>{contact.name}</Link>
                    <span className="truncate text-muted-foreground">{contact.jobTitle}</span>
                  </li>
                ))}
                {contacts.nextCursor && <li className="pt-3 text-muted-foreground">Showing the newest {contacts.items.length}.</li>}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No contacts yet.</p>
            )}
          </Panel>
          <Panel
            title="Deals"
            action={<Link href={{ pathname: `/w/${slug}/deals/new`, query }} className={linkButton({ variant: "ghost", size: "sm" })}>Add deal</Link>}
          >
            <DealList slug={slug} deals={deals} />
          </Panel>
          <Panel title="History"><ActivityFeed slug={slug} activities={activities} /></Panel>
        </div>
        <Panel title="Details">
          <Details
            items={[
              ["Website", company.website && <a href={company.website} target="_blank" rel="noreferrer" className={linkClass}>{new URL(company.website).hostname}</a>],
              ["Employees", company.size?.replace("-", "–")],
              ["Address", company.address],
              ["Added", formatDate(company.createdAt)],
            ]}
          />
        </Panel>
      </div>
    </>
  );
}
