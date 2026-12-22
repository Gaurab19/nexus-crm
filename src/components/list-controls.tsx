import Link from "next/link";
import { linkButton } from "@/components/link-button";

export function Pagination({ basePath, params, nextCursor }: { basePath: string; params: Record<string, string | undefined>; nextCursor: string | null }) {
  const { cursor, ...filters } = params;
  if (!cursor && !nextCursor) return null;
  const query = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
  return (
    <nav aria-label="Pages" className="flex justify-between">
      {cursor ? <Link href={{ pathname: basePath, query }} className={linkButton({ variant: "outline" })}>Back to newest</Link> : <span />}
      {nextCursor && (
        <Link href={{ pathname: basePath, query: { ...query, cursor: nextCursor } }} className={linkButton({ variant: "outline" })}>
          Older
        </Link>
      )}
    </nav>
  );
}
