"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-start justify-center gap-4 px-6">
      <h1 className="text-xl font-semibold tracking-tight">This page couldn&apos;t load</h1>
      <p className="text-sm text-muted-foreground">Nothing was changed. Reload the page to try again.</p>
      <Button onClick={() => window.location.reload()}>Reload</Button>
    </main>
  );
}
