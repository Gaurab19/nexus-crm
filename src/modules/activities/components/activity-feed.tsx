import { ArchiveIcon, ArchiveRestoreIcon, ArrowRightIcon, CheckIcon, MailIcon, PencilIcon, PhoneIcon, PlusIcon, RotateCcwIcon, StickyNoteIcon, UsersIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { linkClass } from "@/components/page";
import type { Activity } from "../repository";

function describe({ type, payload }: Activity): { icon: LucideIcon; before: string; after?: string } {
  switch (type) {
    case "created": return { icon: PlusIcon, before: "added" };
    case "updated": return { icon: PencilIcon, before: "edited" };
    case "archived": return { icon: ArchiveIcon, before: "archived" };
    case "restored": return { icon: ArchiveRestoreIcon, before: "restored" };
    case "note_added":
      switch (payload.kind) {
        case "call": return { icon: PhoneIcon, before: "logged a call with" };
        case "meeting": return { icon: UsersIcon, before: "logged a meeting with" };
        case "email": return { icon: MailIcon, before: "logged an email to" };
        default: return { icon: StickyNoteIcon, before: "added a note to" };
      }
    case "stage_changed": return { icon: ArrowRightIcon, before: "moved", after: ` from ${payload.from} to ${payload.to}` };
    case "task_completed": return { icon: CheckIcon, before: `completed “${payload.task}” for` };
    case "reopened": return { icon: RotateCcwIcon, before: "reopened", after: `, back to ${payload.to}` };
  }
}

function hrefFor(slug: string, { companyId, contactId, dealId }: Activity) {
  if (companyId) return `/w/${slug}/companies/${companyId}`;
  if (contactId) return `/w/${slug}/contacts/${contactId}`;
  return `/w/${slug}/deals/${dealId}`;
}

export function ActivityFeed({ slug, activities }: { slug: string; activities: Activity[] }) {
  if (!activities.length) {
    return <p className="text-sm text-muted-foreground">Nothing yet. Changes your team makes appear here.</p>;
  }
  return (
    <ol className="flex flex-col">
      {activities.map((activity) => {
        const { icon: Icon, before, after } = describe(activity);
        return (
          <li key={activity.id} className="group relative flex gap-3 pb-5 text-sm last:pb-0">
            <span aria-hidden className="absolute top-7 bottom-0 left-3.5 w-px bg-border group-last:hidden" />
            <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Icon className="size-3.5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-4 pt-1">
              <p className="min-w-0 break-words">
                <span className="font-medium">{activity.actor}</span> {before}{" "}
                <Link href={hrefFor(slug, activity)} className={linkClass}>{activity.payload.subject}</Link>
                {after}
              </p>
              <p className="text-xs leading-5 text-muted-foreground"><LocalTime value={activity.createdAt} /></p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
