import { KanbanIcon, PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader, Panel } from "@/components/page";
import { linkButton } from "@/components/link-button";
import { DealBoard } from "@/modules/deals/components/deal-board";
import { DealList } from "@/modules/deals/components/deal-list";
import { CLOSED_DAYS_ON_BOARD, getBoard, listArchivedDeals } from "@/modules/deals/service";
import { today } from "@/modules/tasks/components/task-panel";
import { can } from "@/modules/organizations/permissions";
import { ExportLink } from "@/modules/transfer/components/export-link";
import { requireWorkspace } from "@/modules/organizations/context";

export const metadata: Metadata = { title: "Deals" };

export default async function DealsPage({ params }: PageProps<"/w/[slug]/deals">) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const [{ stages, deals }, archived] = await Promise.all([getBoard(context), listArchivedDeals(context)]);
  const add = <Link href={`/w/${slug}/deals/new`} className={linkButton()}><PlusIcon />Add deal</Link>;

  return (
    <>
      <PageHeader
        title="Deals"
        description={`Drag a deal to move it, or use its Move button. Won and lost show the last ${CLOSED_DAYS_ON_BOARD} days.`}
        actions={<>{can(context.role, "records:export") && <ExportLink slug={slug} type="deals" />}{add}</>}
      />
      {deals.length ? (
        <DealBoard today={today()} slug={slug} stages={stages} deals={deals} />
      ) : (
        <EmptyState icon={KanbanIcon} title="No deals on the board" action={add}>Add an opportunity and move it from first call to won.</EmptyState>
      )}
      {archived.length > 0 && (
        <Panel title={`Archived (${archived.length})`}><DealList slug={slug} deals={archived} /></Panel>
      )}
    </>
  );
}
