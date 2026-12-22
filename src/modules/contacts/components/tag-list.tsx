import Link from "next/link";
import { Badge } from "@/components/ui/badge";

/** Each tag leads to everyone who has it. */
export function TagList({ slug, tags }: { slug: string; tags: string[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {tags.map((tag) => (
        <Link key={tag} href={{ pathname: `/w/${slug}/contacts`, query: { tag } }} className="rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Badge variant="secondary">{tag}</Badge>
        </Link>
      ))}
    </span>
  );
}
