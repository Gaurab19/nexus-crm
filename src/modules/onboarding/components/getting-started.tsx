import { CheckIcon } from "lucide-react";
import Link from "next/link";
import { linkClass, Panel } from "@/components/page";
import { cn } from "@/lib/utils";
import { SampleDataButton } from "./sample-data-button";

export function GettingStarted({ slug, steps, offerSampleData }: {
  slug: string;
  steps: { label: string; detail: string; href: string; done: boolean }[];
  offerSampleData: boolean;
}) {
  return (
    <Panel title={`Get started (${steps.filter(({ done }) => done).length} of ${steps.length})`}>
      <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map(({ label, detail, href, done }, index) => (
          <li key={label} className="flex gap-3 text-sm">
            <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium", done && "border-primary bg-primary text-primary-foreground")}>
              {done ? <CheckIcon className="size-3.5" aria-label="Done" /> : index + 1}
            </span>
            <div>
              <Link href={href} className={linkClass}>{label}</Link>
              <p className="text-muted-foreground">{detail}</p>
            </div>
          </li>
        ))}
      </ol>
      {offerSampleData && (
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t pt-4 text-sm">
          <p className="min-w-0 flex-1 basis-60 text-muted-foreground">Just looking around? Fill this workspace with invented companies, contacts, deals and tasks.</p>
          <SampleDataButton slug={slug} />
        </div>
      )}
    </Panel>
  );
}
