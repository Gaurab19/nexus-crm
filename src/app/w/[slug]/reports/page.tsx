import type { Metadata } from "next";
import Form from "next/form";
import { DataTable } from "@/components/data-table";
import { FilterSelect } from "@/components/list-filters";
import { Avatar, PageHeader, Panel } from "@/components/page";
import { formatMoney } from "@/lib/money";
import { parseFilters } from "@/lib/page";
import { requireWorkspace } from "@/modules/organizations/context";
import { WonChart } from "@/modules/reports/components/won-chart";
import { getReport, PERIODS, reportSchema } from "@/modules/reports/service";

export const metadata: Metadata = { title: "Reports" };

function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl border bg-card p-5 shadow-xs">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tracking-tight break-words tabular-nums">{value}</dd>
      <dd className="text-xs text-muted-foreground">{note}</dd>
    </div>
  );
}

export default async function ReportsPage({ params, searchParams }: PageProps<"/w/[slug]/reports">) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const filters = parseFilters(reportSchema, await searchParams);
  const report = await getReport(context, filters);
  const { currency } = report;
  const money = (minor: number) => formatMoney(minor, currency);
  const mostLost = Math.max(1, ...report.reasons.map(({ deals }) => deals));

  return (
    <>
      <PageHeader
        title="Reports"
        description={`What you won, what you lost and why. Covers deals in ${currency}.`}
        actions={
          <Form action={`/w/${slug}/reports`} className="flex gap-2">
            <FilterSelect name="months" label="Period" value={filters.months ?? "6"} options={PERIODS.map((value) => ({ value, label: `Last ${value} months` }))} />
            {report.currencies.length > 1 && <FilterSelect name="currency" label="Currency" value={currency} options={report.currencies.map((value) => ({ value, label: value }))} />}
          </Form>
        }
      />
      <dl className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Figure label="Won" value={money(report.wonMinor)} note={`${report.wonDeals} ${report.wonDeals === 1 ? "deal" : "deals"}`} />
        <Figure label="Win rate" value={report.winRate === null ? "–" : `${Math.round(report.winRate * 100)}%`} note={`${report.wonDeals} won, ${report.lostDeals} lost`} />
        <Figure label="Average won deal" value={report.averageMinor === null ? "–" : money(report.averageMinor)} note="Value" />
        <Figure label="Time to win" value={report.averageDays === null ? "–" : report.averageDays < 1 ? "Under a day" : `${Math.round(report.averageDays)} ${Math.round(report.averageDays) === 1 ? "day" : "days"}`} note="Average, from adding the deal" />
      </dl>
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <Panel title="Won per month" className="lg:col-span-2"><WonChart months={report.months} currency={currency} /></Panel>
        <Panel title="Why deals were lost">
          {report.reasons.length ? (
            <ul className="flex flex-col gap-3 text-sm">
              {report.reasons.map(({ reason, deals }) => (
                <li key={reason} className="flex flex-col gap-1.5">
                  <span className="flex justify-between gap-3"><span className="min-w-0 break-words">{reason}</span><span className="font-medium tabular-nums">{deals}</span></span>
                  <span aria-hidden className="h-2 rounded-[4px] bg-muted"><span className="block h-full rounded-[4px] bg-primary" style={{ width: `${(deals / mostLost) * 100}%` }} /></span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No deals lost in this period.</p>
          )}
        </Panel>
      </div>
      <h2 className="mt-2 font-semibold tracking-tight">Your team</h2>
      <DataTable caption="Results by person" columns={["Person", "Won", "Deals won", "Deals lost", "Open now", "Calls, meetings, emails"]}>
        {report.people.map((person) => (
          <tr key={person.userId ?? "nobody"}>
            <td><span className="flex items-center gap-3 font-medium whitespace-nowrap"><Avatar name={person.name} />{person.name}</span></td>
            <td className="whitespace-nowrap tabular-nums">{money(person.won.minor)}</td>
            <td className="tabular-nums">{person.won.deals}</td>
            <td className="tabular-nums">{person.lost}</td>
            <td className="whitespace-nowrap tabular-nums">{money(person.openMinor)}</td>
            <td className="tabular-nums">{person.logged}</td>
          </tr>
        ))}
      </DataTable>
      <p className="text-xs text-muted-foreground">Months follow UTC. Archived deals aren&apos;t counted.</p>
    </>
  );
}
