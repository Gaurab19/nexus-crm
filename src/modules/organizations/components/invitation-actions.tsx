"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import { authClient } from "@/modules/auth/auth-client";

export function AcceptInvitationButton({ token, organization }: { token: string; organization: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  async function accept() {
    setPending(true);
    const result = await apiRequest<{ slug: string }>("POST", "/api/invitations/accept", { token });
    if (result.error) {
      setPending(false);
      toast.error("This invitation can no longer be used. Ask for a new one.");
      return;
    }
    router.push(`/w/${result.data.slug}`);
  }
  return <Button size="lg" onClick={accept} disabled={pending}>{pending ? "Joining…" : `Join ${organization}`}</Button>;
}

export function SwitchAccountButton() {
  async function signOut() {
    const { error } = await authClient.signOut();
    if (error) toast.error("Couldn't sign you out. Try again.");
    else window.location.reload();
  }
  return <Button size="lg" variant="outline" onClick={signOut}>Sign out and use another account</Button>;
}
