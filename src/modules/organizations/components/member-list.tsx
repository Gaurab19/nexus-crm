import { ConfirmButton } from "@/components/confirm-button";
import { DataTable } from "@/components/data-table";
import { Avatar } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { capitalize, formatDate } from "@/lib/format";
import type { WorkspaceContext } from "../context";
import { canManageMember } from "../permissions";
import { listMembers } from "../service";
import { RoleSelect } from "./role-select";

export async function MemberList({ context }: { context: WorkspaceContext }) {
  const members = await listMembers(context);
  const { slug, name: workspace } = context.organization;
  return (
    <DataTable caption="Workspace members" columns={["Name", "Email", "Role", "Joined", "Actions"]}>
      {members.map((member) => {
        const isSelf = member.userId === context.userId;
        const endpoint = `/api/organizations/${slug}/members/${member.userId}`;
        return (
          <tr key={member.userId}>
            <td>
              <span className="flex items-center gap-3 font-medium">
                <Avatar name={member.name} />
                {member.name}{isSelf && " (you)"}
              </span>
            </td>
            <td className="text-muted-foreground">{member.email}</td>
            <td>
              {context.role === "owner" ? (
                <RoleSelect slug={slug} userId={member.userId} name={member.name} role={member.role} />
              ) : (
                <Badge variant="secondary">{capitalize(member.role)}</Badge>
              )}
            </td>
            <td className="whitespace-nowrap text-muted-foreground">{formatDate(member.joinedAt)}</td>
            <td>
              {isSelf ? (
                <ConfirmButton
                  endpoint={endpoint}
                  title={`Leave ${workspace}?`}
                  description="You'll lose access straight away. Someone has to invite you to come back."
                  label="Leave workspace"
                  successMessage="You left the workspace"
                  leaveTo="/"
                  trigger={<Button variant="ghost" size="sm">Leave</Button>}
                />
              ) : canManageMember(context.role, member.role) ? (
                <ConfirmButton
                  endpoint={endpoint}
                  title={`Remove ${member.name}?`}
                  description="They lose access straight away. Their deals and tasks stay, but nobody will be assigned to them."
                  label="Remove member"
                  successMessage={`${member.name} was removed`}
                  trigger={<Button variant="ghost" size="sm" aria-label={`Remove ${member.name}`}>Remove</Button>}
                />
              ) : null}
            </td>
          </tr>
        );
      })}
    </DataTable>
  );
}

export function MemberListSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <span className="sr-only">Loading members</span>
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-5 w-2/3" />
    </div>
  );
}
