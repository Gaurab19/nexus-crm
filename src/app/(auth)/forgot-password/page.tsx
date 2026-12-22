import type { Metadata } from "next";
import Link from "next/link";
import { FocusedPage } from "@/components/focused-page";
import { emailEnabled } from "@/lib/email/send";
import { ForgotPasswordForm } from "@/modules/auth/components/password-reset-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <FocusedPage
      title="Reset your password"
      description={emailEnabled ? "Enter your email and we'll send you a link." : "This site isn't set up to send email yet, so passwords can't be reset here."}
      footer={<Link href="/sign-in" className="font-medium text-foreground underline underline-offset-4">Back to sign in</Link>}
    >
      {emailEnabled && <ForgotPasswordForm />}
    </FocusedPage>
  );
}
