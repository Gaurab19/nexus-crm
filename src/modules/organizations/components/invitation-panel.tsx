import { ConfirmButton } from "@/components/confirm-button";
import { Panel } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { capitalize, formatDate } from "@/lib/format";
import type { WorkspaceContext } from "../context";
import { canManageMember } from "../permissions";
import { INVITE_ROLES } from "../schemas";
import { listInvitations } from "../team-service";
import { InviteForm } from "./invite-form";

export async function InvitationPanel({ context }: { context: WorkspaceContext }) {
  const invitations = await listInvitations(context);
  const { slug } = context.organization;
  // eslint-disable-next-line react-hooks/purity -- a server component renders once per request
  const now = Date.now();
  return (
    <Panel title="Invite someone">
      <div className="flex flex-col gap-4">
        <InviteForm slug={slug} roles={INVITE_ROLES.filter((role) => canManageMember(context.role, role))} />
        {invitations.length > 0 && (
          <ul aria-label="Open invitations" className="flex flex-col divide-y border-t text-sm">
            {invitations.map((invitation) => (
              <li key={invitation.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 last:pb-0">
                <span className="min-w-0 break-all">{invitation.email}</span>
                <Badge variant="secondary">{capitalize(invitation.role)}</Badge>
                <span className="text-xs text-muted-foreground">
                  {invitation.expiresAt.getTime() < now ? "Expired, invite again to renew" : `Open until ${formatDate(invitation.expiresAt)}`}
                </span>
                {canManageMember(context.role, invitation.role) && (
                  <span className="ml-auto">
                    <ConfirmButton
                      endpoint={`/api/organizations/${slug}/invitations/${invitation.id}`}
                      title="Cancel this invitation?"
                      description={`The link sent to ${invitation.email} stops working.`}
                      label="Cancel invitation"
                      successMessage="Invitation cancelled"
                      trigger={<Button variant="ghost" size="sm" aria-label={`Cancel invitation to ${invitation.email}`}>Cancel</Button>}
                    />
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
