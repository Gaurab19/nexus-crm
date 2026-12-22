import { cn } from "@/lib/utils";

/** Cells that only fit on wider screens. Use the same class on the column and its cells. */
export const WIDE_ONLY = "max-lg:hidden";

/** Scrolls inside its own frame on narrow screens, so the page itself never moves sideways. */
export function DataTable({ caption, columns, children }: {
  caption: string;
  columns: (string | { label: string; className: string })[];
  children: React.ReactNode;
}) {
  return (
    <div className="relative overflow-x-auto rounded-2xl border bg-card shadow-xs">
      <table className="w-full text-left text-sm [&_td]:px-5 [&_td]:py-3.5 [&_th]:px-5 [&_th]:py-3">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b text-xs text-muted-foreground">
          <tr>
            {columns.map((column) => {
              const { label, className } = typeof column === "string" ? { label: column, className: "" } : column;
              return <th key={label} scope="col" className={cn("font-medium whitespace-nowrap", className)}>{label}</th>;
            })}
          </tr>
        </thead>
        <tbody className="divide-y [&_tr]:transition-colors [&_tr]:hover:bg-primary/4">{children}</tbody>
      </table>
    </div>
  );
}
