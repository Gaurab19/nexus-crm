"use client";

import { MailIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "../auth-client";

export function VerifyEmailBanner({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");

  async function send() {
    setState("sending");
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: window.location.pathname });
    setState(error ? "idle" : "sent");
    if (error) toast.error("Couldn't send the email. Try again in a moment.");
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-primary/25 bg-primary/5 px-4 py-2.5 text-sm">
      <MailIcon className="size-4 shrink-0 text-primary" aria-hidden />
      <p className="min-w-0 flex-1 basis-56 break-words" role="status">
        {state === "sent" ? `Sent. Open the link in the email to ${email}.` : `Confirm that ${email} is yours, so you can recover your account.`}
      </p>
      {state !== "sent" && (
        <Button variant="outline" size="sm" onClick={send} disabled={state === "sending"}>
          {state === "sending" ? "Sending…" : "Send confirmation email"}
        </Button>
      )}
    </div>
  );
}
