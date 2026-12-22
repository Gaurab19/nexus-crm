import { cn } from "@/lib/utils";

/** Three linked points: a contact, a company and a deal. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2 font-semibold tracking-tight", className)}>
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M6 17V7l12 10V7" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="6" cy="17" r="2.5" fill="currentColor" stroke="none" />
        <circle cx="18" cy="7" r="2.5" fill="currentColor" stroke="none" />
      </svg>
      Nexus CRM
    </span>
  );
}
