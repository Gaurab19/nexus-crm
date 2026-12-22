import { CalendarIcon, CheckIcon } from "lucide-react";
import { Logo } from "@/components/logo";
import { Avatar } from "@/components/page";

const CARD = "rounded-2xl bg-white p-4 text-sm text-neutral-900 border border-black/5 shadow-xl shadow-emerald-950/10";

/** A drawing of the app with invented records. Hidden from screen readers, because it says nothing they need. */
function Preview() {
  return (
    <div aria-hidden className="relative w-full max-w-md select-none">
      <div className={CARD}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-semibold">Fleet tracking rollout</p>
            <p className="text-neutral-500">Harbour Logistics</p>
          </div>
          <p className="text-lg font-semibold tabular-nums">NPR 48,000</p>
        </div>
        <div className="mt-4 grid grid-cols-4 gap-1.5 text-[0.6875rem] text-neutral-500">
          {["Qualified", "Meeting", "Proposal", "Negotiation"].map((stage, index) => (
            <div key={stage} className="flex flex-col gap-1.5">
              <span className={index < 3 ? "h-1.5 rounded-full bg-primary" : "h-1.5 rounded-full bg-neutral-200"} />
              {stage}
            </div>
          ))}
        </div>
      </div>
      <div className={`${CARD} mt-4 ml-12 flex items-center gap-3`}>
        <Avatar name="Maya Okafor" className="size-9" />
        <div className="min-w-0">
          <p className="font-medium">Maya Okafor</p>
          <p className="truncate text-neutral-500">Budget approved. Wants two phases.</p>
        </div>
      </div>
      <div className={`${CARD} mt-4 mr-12 flex items-center gap-3`}>
        <span className="flex size-5 items-center justify-center rounded-md bg-primary text-primary-foreground"><CheckIcon className="size-3.5" /></span>
        <p className="font-medium">Send the revised quote</p>
        <p className="ml-auto flex items-center gap-1 text-xs text-neutral-500"><CalendarIcon className="size-3" />Today</p>
      </div>
    </div>
  );
}

/** A single task on its own page: signing in, signing up, creating a workspace. */
export function FocusedPage({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <main className="flex flex-col px-6 py-8 md:px-10">
        <Logo className="text-primary" />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-7 py-10">
          <div className="flex flex-col gap-2">
            <h1 className="text-3xl font-semibold tracking-tight text-balance">{title}</h1>
            <p className="text-muted-foreground">{description}</p>
          </div>
          {children}
          {footer && <div className="text-sm text-muted-foreground">{footer}</div>}
        </div>
      </main>
      <aside className="m-3 hidden flex-col items-center justify-center gap-12 rounded-3xl bg-brand bg-[radial-gradient(circle,oklch(0.52_0.105_165/0.16)_1px,transparent_1px)] bg-[size:22px_22px] px-12 lg:flex">
        <Preview />
        <p className="max-w-md text-center text-3xl leading-tight font-semibold tracking-tight text-balance">
          Know who you&apos;re talking to and what happens next.
        </p>
      </aside>
    </div>
  );
}
