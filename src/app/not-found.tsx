import Link from "next/link";
import { linkButton } from "@/components/link-button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-start justify-center gap-4 px-6">
      <h1 className="text-xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-sm text-muted-foreground">
        This page doesn&apos;t exist, or you don&apos;t have access to it. Check the address, or ask the
        workspace owner.
      </p>
      <Link href="/" className={linkButton()}>
        Go to your workspace
      </Link>
    </main>
  );
}
