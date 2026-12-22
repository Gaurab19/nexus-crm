import { CheckIcon } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DataTable } from "@/components/data-table";
import { PageHeader } from "@/components/page";
import { capitalize } from "@/lib/format";
import { InvitationPanel } from "@/modules/organizations/components/invitation-panel";
import { MemberList, MemberListSkeleton } from "@/modules/organizations/components/member-list";
import { requireWorkspace } from "@/modules/organizations/context";
import { can, PERMISSION_LABELS, ROLES, type Permission } from "@/modules/organizations/permissions";

export const metadata: Metadata = { title: "Team" };

export default async function MembersPage({ params }: PageProps<"/w/[slug]/members">) {
  // Awaited before anything is streamed, so a stranger gets a real 404 status.
  const context = await requireWorkspace((await params).slug);
  const permissions = Object.entries(PERMISSION_LABELS) as [Permission, string][];

  return (
    <>
      <PageHeader title="Team" description={`Your role here is ${context.role}.`} />
      <Suspense fallback={<MemberListSkeleton />}>
        <MemberList context={context} />
      </Suspense>
      {can(context.role, "members:manage") && <InvitationPanel context={context} />}
      <h2 className="mt-2 font-semibold tracking-tight">What each role can do</h2>
      <DataTable caption="Permissions by role" columns={["Permission", ...ROLES.map(capitalize)]}>
        {permissions.map(([permission, label]) => (
          <tr key={permission}>
            <th scope="row" className="font-normal">{label}</th>
            {ROLES.map((role) => (
              <td key={role}>
                {can(role, permission) ? <CheckIcon className="size-4 text-primary" aria-label="Yes" /> : <span className="text-muted-foreground">No</span>}
              </td>
            ))}
          </tr>
        ))}
      </DataTable>
    </>
  );
}
