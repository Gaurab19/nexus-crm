import { DownloadIcon } from "lucide-react";
import { linkButton } from "@/components/link-button";
import type { ExportType } from "../schemas";

/** A plain link, not next/link, because the answer is a file and must not be fetched in advance. */
export function ExportLink({ slug, type }: { slug: string; type: ExportType }) {
  return (
    <a href={`/api/organizations/${slug}/export/${type}`} download className={linkButton({ variant: "outline" })}>
      <DownloadIcon />Export
    </a>
  );
}
