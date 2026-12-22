"use client";

import Link from "next/link";
import { useState } from "react";
import { PasswordField } from "@/components/password-field";
import { TextField } from "@/components/text-field";
import { linkButton } from "@/components/link-button";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { authClient } from "../auth-client";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    setPending(true);
    setError(undefined);
    const result = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setPending(false);
    if (result.error) setError(result.error.status === 429 ? "Too many attempts. Wait a few seconds and try again." : "Something went wrong. Try again.");
    else setSent(true);
  }

  // The same words whether or not the account exists, so this page can't be used to find out who has one.
  if (sent) return <p role="status" className="text-sm">If that address has an account, a link to choose a new password is on its way. It works for one hour.</p>;
  return (
    <form method="post" onSubmit={handleSubmit}>
      <FieldGroup>
        <TextField name="email" label="Email" type="email" autoComplete="email" required />
        {error && <FieldError>{error}</FieldError>}
        <Button type="submit" size="lg" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</Button>
      </FieldGroup>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const newPassword = String(new FormData(event.currentTarget).get("password"));
    setPending(true);
    setError(undefined);
    const result = await authClient.resetPassword({ newPassword, token });
    setPending(false);
    if (result.error) setError(result.error.message ?? "Something went wrong. Try again.");
    else setDone(true);
  }

  if (done) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="status" className="text-sm">Your password is changed, and every device was signed out.</p>
        <Link href="/sign-in" className={linkButton({ size: "lg" })}>Sign in</Link>
      </div>
    );
  }
  return (
    <form method="post" onSubmit={handleSubmit}>
      <FieldGroup>
        <PasswordField name="password" label="New password" description="At least 12 characters." autoComplete="new-password" minLength={12} maxLength={128} required />
        {error && <FieldError>{error}</FieldError>}
        <Button type="submit" size="lg" disabled={pending}>{pending ? "Saving…" : "Change password"}</Button>
      </FieldGroup>
    </form>
  );
}
