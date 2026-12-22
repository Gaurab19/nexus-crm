import type { Metadata } from "next";
import Link from "next/link";
import { FocusedPage } from "@/components/focused-page";
import { linkButton } from "@/components/link-button";
import { ResetPasswordForm } from "@/modules/auth/components/password-reset-forms";

// The address holds a secret, so don't pass it on to any site linked from here.
export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  if (typeof token !== "string") {
    return (
      <FocusedPage title="This link doesn't work" description="It may have expired or been used already. Ask for a new one.">
        <Link href="/forgot-password" className={linkButton({ size: "lg" })}>Get a new link</Link>
      </FocusedPage>
    );
  }
  return (
    <FocusedPage title="Choose a new password" description="You'll be signed out everywhere else.">
      <ResetPasswordForm token={token} />
    </FocusedPage>
  );
}
