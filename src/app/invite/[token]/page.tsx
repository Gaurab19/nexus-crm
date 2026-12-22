import type { Metadata } from "next";
import Link from "next/link";
import { FocusedPage } from "@/components/focused-page";
import { linkButton } from "@/components/link-button";
import { getCurrentUser } from "@/modules/auth/session";
import { AcceptInvitationButton, SwitchAccountButton } from "@/modules/organizations/components/invitation-actions";
import { getInvitation } from "@/modules/organizations/team-service";

// The address holds a secret, so don't pass it on to any site linked from here.
export const metadata: Metadata = { title: "Invitation", referrer: "no-referrer" };

export default async function InvitationPage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const [invitation, user] = await Promise.all([getInvitation(token), getCurrentUser()]);

  if (!invitation) {
    return (
      <FocusedPage title="This invitation doesn't work" description="It may have expired, been used already, or been replaced by a newer one. Ask the person who invited you to send it again.">
        <Link href="/" className={linkButton({ size: "lg" })}>Go to Nexus CRM</Link>
      </FocusedPage>
    );
  }

  const { organization, inviter, email, role } = invitation;
  const next = `/invite/${token}`;
  return (
    <FocusedPage title={`Join ${organization}`} description={`${inviter} invited ${email} to work together as ${role === "admin" ? "an admin" : "a member"}.`}>
      {!user ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm">Use the address {email} to continue.</p>
          <Link href={{ pathname: "/sign-up", query: { next } }} className={linkButton({ size: "lg" })}>Create an account</Link>
          <Link href={{ pathname: "/sign-in", query: { next } }} className={linkButton({ size: "lg", variant: "outline" })}>I already have an account</Link>
        </div>
      ) : user.email.toLowerCase() === email ? (
        <AcceptInvitationButton token={token} organization={organization} />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm">You&apos;re signed in as {user.email}, but this invitation is for {email}.</p>
          <SwitchAccountButton />
        </div>
      )}
    </FocusedPage>
  );
}
