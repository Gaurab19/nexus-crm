"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";

export function SampleDataButton({ slug }: { slug: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  async function add() {
    setPending(true);
    const { error } = await apiRequest("POST", `/api/organizations/${slug}/sample-data`, {});
    setPending(false);
    if (error) toast.error(error.message);
    else toast.success("Sample records added");
    router.refresh();
  }
  return <Button variant="outline" onClick={add} disabled={pending}>{pending ? "Adding…" : "Add sample records"}</Button>;
}
