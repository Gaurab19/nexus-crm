"use client";

import { ArchiveIcon, ArchiveRestoreIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";

/** No confirmation, because the same button undoes it. */
export function ArchiveButton({ endpoint, archived }: { endpoint: string; archived: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleClick() {
    setPending(true);
    const { error } = await apiRequest("PUT", `${endpoint}/archived`, { archived: !archived });
    setPending(false);
    if (error) toast.error(error.message);
    else toast.success(archived ? "Restored" : "Archived. You can restore it at any time.");
    router.refresh();
  }

  return (
    <Button variant="outline" onClick={handleClick} disabled={pending}>
      {archived ? <ArchiveRestoreIcon /> : <ArchiveIcon />}
      {archived ? "Restore" : "Archive"}
    </Button>
  );
}
