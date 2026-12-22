import Link from "next/link";
import { linkClass } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";

type Deal = { id: string; name: string; valueMinor: number; currency: string; stageName: string };

/** Compact list for contact and company pages. */
export function DealList({ slug, deals }: { slug: string; deals: Deal[] }) {
  if (!deals.length) return <p className="text-sm text-muted-foreground">No deals yet.</p>;
  return (
    <ul className="flex flex-col divide-y text-sm">
      {deals.map((deal) => (
        <li key={deal.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
          <Link href={`/w/${slug}/deals/${deal.id}`} className={`${linkClass} min-w-0 truncate`}>{deal.name}</Link>
          <span className="flex shrink-0 items-center gap-2">
            <span className="tabular-nums">{formatMoney(deal.valueMinor, deal.currency)}</span>
            <Badge variant="secondary">{deal.stageName}</Badge>
          </span>
        </li>
      ))}
    </ul>
  );
}
