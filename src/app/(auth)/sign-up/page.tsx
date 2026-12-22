import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FocusedPage } from "@/components/focused-page";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { AuthForm } from "@/modules/auth/components/auth-form";
import { getCurrentUser } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  const next = safeRedirectPath((await searchParams).next);
  if (await getCurrentUser()) redirect(next);

  return (
    <FocusedPage
      title="Create your account"
      description="You'll set up your workspace next."
      footer={
        <>
          Already have an account?{" "}
          <Link
            href={{ pathname: "/sign-in", query: { next } }}
            className="font-medium text-foreground underline underline-offset-4"
          >
            Sign in
          </Link>
        </>
      }
    >
      <AuthForm mode="sign-up" next={next} />
    </FocusedPage>
  );
}
