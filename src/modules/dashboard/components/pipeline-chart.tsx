import { formatTotals, type Total } from "@/lib/money";

type Row = { id: string; name: string; currency: string | null; deals: number; minor: number };

/**
 * Bars show value while every deal uses one currency. With several, values have no common length, so they show the
 * number of deals. Each bar carries its numbers as text, so nothing depends on hovering or on judging lengths.
 */
export function PipelineChart({ stages }: { stages: Row[] }) {
  const byStage = new Map<string, { name: string; deals: number; totals: Total[] }>();
  for (const { id, name, currency, deals, minor } of stages) {
    const stage = byStage.get(id) ?? { name, deals: 0, totals: [] };
    stage.deals += deals;
    if (currency) stage.totals.push({ currency, minor });
    byStage.set(id, stage);
  }
  const mixed = new Set(stages.flatMap(({ currency }) => currency ?? [])).size > 1;
  const rows = [...byStage.entries()].map(([id, stage]) => ({ ...stage, id, size: mixed ? stage.deals : (stage.totals[0]?.minor ?? 0) }));
  const max = Math.max(1, ...rows.map(({ size }) => size));

  return (
    <ul className="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-[auto_1fr_auto]">
      {rows.map(({ id, name, deals, totals, size }) => (
        <li key={id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 sm:col-span-3 sm:grid-cols-subgrid">
          <span className="font-medium">{name}</span>
          <div aria-hidden className="h-3 rounded-[4px] bg-muted max-sm:order-last max-sm:col-span-2">
            <div className="h-full rounded-[4px] bg-primary" style={{ width: `${(size / max) * 100}%` }} />
          </div>
          <span className="text-right tabular-nums">
            {deals > 0 && <span className="font-medium">{formatTotals(totals)} </span>}
            <span className="text-muted-foreground">{deals} {deals === 1 ? "deal" : "deals"}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
