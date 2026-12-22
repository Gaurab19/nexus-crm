import { PencilIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArchiveButton } from "@/components/archive-button";
import { Details, linkClass, PageHeader, Panel } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { linkButton } from "@/components/link-button";
import { formatDate } from "@/lib/format";
import { parseId } from "@/lib/http";
import { formatMoney } from "@/lib/money";
import { loadOr404 } from "@/lib/page";
import { ActivityFeed } from "@/modules/activities/components/activity-feed";
import { listActivities } from "@/modules/activities/service";
import { StageSteps } from "@/modules/deals/components/stage-steps";
import { getDeal, listStages } from "@/modules/deals/service";
import { requireWorkspace } from "@/modules/organizations/context";
import { TaskPanel } from "@/modules/tasks/components/task-panel";
import { can } from "@/modules/organizations/permissions";

export const metadata: Metadata = { title: "Deal" };

export default async function DealPage({ params }: PageProps<"/w/[slug]/deals/[id]">) {
  const { slug, id } = await params;
  const context = await requireWorkspace(slug);
  const deal = await loadOr404(async () => getDeal(context, parseId(id)));
  const [activities, stages] = await Promise.all([listActivities(context, { dealId: deal.id }), listStages(context)]);

  return (
    <>
      <PageHeader
        back={{ href: `/w/${slug}/deals`, label: "All deals" }}
        title={deal.name}
        description={<span className="text-lg font-semibold text-foreground tabular-nums">{formatMoney(deal.valueMinor, deal.currency)}</span>}
        actions={
          <>
            {deal.archivedAt && <Badge variant="outline">Archived</Badge>}
            {can(context.role, "records:archive") && (
              <ArchiveButton endpoint={`/api/organizations/${slug}/deals/${deal.id}`} archived={Boolean(deal.archivedAt)} />
            )}
            <Link href={`/w/${slug}/deals/${deal.id}/edit`} className={linkButton({ variant: "outline" })}><PencilIcon />Edit</Link>
          </>
        }
      />
      <StageSteps slug={slug} dealId={deal.id} dealName={deal.name} lostReason={deal.lostReason} stages={stages} stageId={deal.stageId} disabled={Boolean(deal.archivedAt)} />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <TaskPanel context={context} link={{ dealId: deal.id }} />
          <Panel title="History"><ActivityFeed slug={slug} activities={activities} /></Panel>
        </div>
        <Panel title="Details">
          <Details
            items={[
              ["Company", deal.companyId && <Link href={`/w/${slug}/companies/${deal.companyId}`} className={linkClass}>{deal.companyName}</Link>],
              ["Contact", deal.contactId && <Link href={`/w/${slug}/contacts/${deal.contactId}`} className={linkClass}>{deal.contactName}</Link>],
              ["Owner", deal.ownerName],
              ["Expected to close", deal.expectedCloseOn && formatDate(deal.expectedCloseOn)],
              ...(deal.closedAt ? [["Closed", formatDate(deal.closedAt)] as [string, string]] : []),
            ]}
          />
        </Panel>
      </div>
    </>
  );
}
