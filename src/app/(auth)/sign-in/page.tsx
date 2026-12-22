import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FocusedPage } from "@/components/focused-page";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { AuthForm } from "@/modules/auth/components/auth-form";
import { getCurrentUser } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const next = safeRedirectPath((await searchParams).next);
  if (await getCurrentUser()) redirect(next);

  return (
    <FocusedPage
      title="Sign in"
      description="Welcome back. Enter your email and password."
      footer={
        <>
          New to Nexus?{" "}
          <Link
            href={{ pathname: "/sign-up", query: { next } }}
            className="font-medium text-foreground underline underline-offset-4"
          >
            Create an account
          </Link>
        </>
      }
    >
      <AuthForm mode="sign-in" next={next} />
    </FocusedPage>
  );
}
