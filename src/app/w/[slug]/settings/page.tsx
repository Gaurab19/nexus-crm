import type { Metadata } from "next";
import { PageHeader, Panel } from "@/components/page";
import { StageEditor } from "@/modules/deals/components/stage-editor";
import { listStages } from "@/modules/deals/service";
import { WorkspaceForm } from "@/modules/organizations/components/workspace-form";
import { requireWorkspace } from "@/modules/organizations/context";
import { can } from "@/modules/organizations/permissions";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ params }: PageProps<"/w/[slug]/settings">) {
  const context = await requireWorkspace((await params).slug);
  const { organization, role } = context;
  const stages = (await listStages(context)).filter(({ kind }) => kind === "open").map(({ id, name }) => ({ id, name }));

  return (
    <>
      <PageHeader title="Settings" />
      {/* Hiding the forms is a courtesy. The services enforce the rules. */}
      {can(role, "organization:update") ? (
        <Panel title="Workspace"><WorkspaceForm slug={organization.slug} name={organization.name} currency={organization.currency} /></Panel>
      ) : (
        <p className="text-sm text-muted-foreground">Only owners and admins can change settings for {organization.name}.</p>
      )}
      {can(role, "pipeline:manage") && (
        <Panel title="Deal stages">
          <StageEditor slug={organization.slug} stages={stages} />
        </Panel>
      )}
    </>
  );
}
