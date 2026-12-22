import { formatMoney } from "@/lib/money";
import type { Report } from "../service";

const monthName = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });
const fullName = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" });

/** One bar per month. Hover or focus shows the exact amount, and a table holds the same numbers for screen readers. */
export function WonChart({ months, currency }: { months: Report["months"]; currency: string }) {
  const max = Math.max(...months.map(({ minor }) => minor));
  if (!max) return <p className="text-sm text-muted-foreground">No deals won in this period.</p>;
  return (
    <>
      <div aria-hidden className="flex gap-1.5 border-b sm:gap-3">
        {months.map(({ month, minor, deals }, index) => (
          <div key={month} className="group relative flex h-52 min-w-0 flex-1 items-end justify-center">
            <div className="w-full max-w-10 rounded-t-[4px] bg-primary transition-opacity group-hover:opacity-80" style={{ height: `${(minor / max) * 82}%` }} />
            {minor === max && index === months.findIndex((other) => other.minor === max) && (
              <span className="absolute text-xs font-medium whitespace-nowrap group-hover:hidden max-sm:hidden" style={{ bottom: "85%" }}>{formatMoney(minor, currency)}</span>
            )}
            <div className="pointer-events-none absolute top-0 z-10 hidden rounded-lg border bg-popover px-2.5 py-1.5 text-center text-xs whitespace-nowrap shadow-md group-hover:block">
              <p className="font-semibold">{formatMoney(minor, currency)}</p>
              <p className="text-muted-foreground">{fullName.format(new Date(`${month}-01`))}, {deals} {deals === 1 ? "deal" : "deals"}</p>
            </div>
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-2 flex gap-1.5 text-center text-xs text-muted-foreground sm:gap-3">
        {months.map(({ month }) => <span key={month} className="min-w-0 flex-1">{monthName.format(new Date(`${month}-01`))}</span>)}
      </div>
      <table className="sr-only">
        <caption>Value won per month</caption>
        <thead><tr><th scope="col">Month</th><th scope="col">Value won</th><th scope="col">Deals</th></tr></thead>
        <tbody>
          {months.map(({ month, minor, deals }) => (
            <tr key={month}><th scope="row">{fullName.format(new Date(`${month}-01`))}</th><td>{formatMoney(minor, currency)}</td><td>{deals}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
