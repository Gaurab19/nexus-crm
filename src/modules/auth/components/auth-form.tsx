"use client";

import Link from "next/link";
import { useState } from "react";
import { PasswordField } from "@/components/password-field";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { authClient } from "../auth-client";

export function AuthForm({ mode, next }: { mode: "sign-in" | "sign-up"; next: string }) {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const isSignUp = mode === "sign-up";

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));

    setPending(true);
    setError(undefined);
    const result = isSignUp
      ? await authClient.signUp.email({ name: String(form.get("name")).trim(), email, password })
      : await authClient.signIn.email({ email, password });

    if (result.error) {
      setError(
        result.error.status === 429
          ? "Too many attempts. Wait a few seconds and try again."
          : (result.error.message ?? "Something went wrong. Try again."),
      );
      setPending(false);
      return;
    }
    // A full page load, so nothing cached for a previous user survives.
    window.location.assign(next);
  }

  return (
    // POST so that a submit before the script loads can't put the password in the URL.
    <form method="post" onSubmit={handleSubmit}>
      <FieldGroup>
        {isSignUp && <TextField name="name" label="Your name" autoComplete="name" required maxLength={100} />}
        <TextField name="email" label="Email" type="email" autoComplete="email" required />
        <PasswordField
          name="password"
          label="Password"
          autoComplete={isSignUp ? "new-password" : "current-password"}
          description={isSignUp ? "At least 12 characters." : undefined}
          minLength={isSignUp ? 12 : undefined}
          maxLength={128}
          required
        />
        {!isSignUp && (
          <Link href="/forgot-password" className="-mt-2 self-start text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
            Forgot your password?
          </Link>
        )}
        {error && <FieldError>{error}</FieldError>}
        <Button type="submit" size="lg" disabled={pending}>
          {isSignUp ? (pending ? "Creating account…" : "Create account") : pending ? "Signing in…" : "Sign in"}
        </Button>
      </FieldGroup>
    </form>
  );
}
