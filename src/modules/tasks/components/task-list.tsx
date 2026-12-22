"use client";

import { CalendarIcon, FlagIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useOptimistic } from "react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/confirm-button";
import { Avatar } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { apiRequest } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Task } from "../repository";

function dueText(dueOn: string, today: string) {
  if (dueOn === today) return "Today";
  return dueOn < today ? `Overdue, ${formatDate(dueOn)}` : formatDate(dueOn);
}

const GROUPS: { label: string; includes: (dueOn: string | null, today: string) => boolean }[] = [
  { label: "Overdue", includes: (dueOn, today) => dueOn !== null && dueOn < today },
  { label: "Today", includes: (dueOn, today) => dueOn === today },
  { label: "Upcoming", includes: (dueOn, today) => dueOn !== null && dueOn > today },
  { label: "No due date", includes: (dueOn) => dueOn === null },
];

/** `today` comes from the server, so both renders agree on what is overdue. */
export function TaskList({ slug, tasks, today, emptyText, compact = false, grouped = false }: {
  slug: string;
  tasks: Task[];
  today: string;
  emptyText: string;
  compact?: boolean;
  /** Split by when they are due. */
  grouped?: boolean;
}) {
  const router = useRouter();
  const [shown, toggle] = useOptimistic(tasks, (current, id: string) =>
    current.map((task) => (task.id === id ? { ...task, completedAt: task.completedAt ? null : new Date() } : task)),
  );

  function handleToggle(task: Task) {
    startTransition(async () => {
      toggle(task.id);
      const { error } = await apiRequest("PATCH", `/api/organizations/${slug}/tasks/${task.id}`, { completed: !task.completedAt });
      if (error) toast.error(error.message);
      else toast.success(task.completedAt ? "Task reopened" : "Task completed");
      startTransition(() => router.refresh());
    });
  }

  if (!shown.length) return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  const renderTask = (task: Task) => {
    const overdue = Boolean(task.dueOn && task.dueOn < today && !task.completedAt);
    return (
      <li key={task.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
        <Checkbox className="mt-0.5" checked={Boolean(task.completedAt)} onCheckedChange={() => handleToggle(task)} aria-label={`Complete ${task.title}`} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className={cn("break-words", task.completedAt && "text-muted-foreground line-through")}>{task.title}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {task.dueOn && (
              <span className={cn("flex items-center gap-1", overdue && "font-medium text-destructive")}>
                <CalendarIcon className="size-3" aria-hidden />
                {dueText(task.dueOn, today)}
              </span>
            )}
            {task.priority !== "normal" && (
              <span className={cn("flex items-center gap-1", task.priority === "high" && "font-medium text-foreground")}>
                <FlagIcon className={cn("size-3", task.priority === "high" && "fill-current")} aria-hidden />
                {task.priority === "high" ? "High priority" : "Low priority"}
              </span>
            )}
            {!compact && task.contactId && <Link href={`/w/${slug}/contacts/${task.contactId}`} className="underline-offset-4 hover:underline">{task.contactName}</Link>}
            {!compact && task.dealId && <Link href={`/w/${slug}/deals/${task.dealId}`} className="underline-offset-4 hover:underline">{task.dealName}</Link>}
          </div>
        </div>
        {task.assigneeName && (
          <span title={task.assigneeName}>
            <Avatar name={task.assigneeName} className="size-6 text-[0.65rem]" />
            <span className="sr-only">Assigned to {task.assigneeName}</span>
          </span>
        )}
        {!compact && (
          <ConfirmButton
            endpoint={`/api/organizations/${slug}/tasks/${task.id}`}
            title="Delete this task?"
            description={`“${task.title}” will be gone for good. To keep a record, complete it instead.`}
            label="Delete task"
            successMessage="Task deleted"
            trigger={<Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Delete ${task.title}`}><Trash2Icon /></Button>}
          />
        )}
      </li>
    );
  };
  const list = (items: Task[]) => <ul className="flex flex-col divide-y text-sm">{items.map(renderTask)}</ul>;
  if (!grouped) return list(shown);
  return (
    <div className="flex flex-col gap-5">
      {GROUPS.map(({ label, includes }) => {
        const items = shown.filter(({ dueOn }) => includes(dueOn, today));
        if (!items.length) return null;
        return (
          <section key={label} aria-label={label} className="rounded-2xl border bg-card p-5 shadow-xs">
            <h2 className={cn("mb-4 flex items-center gap-2 font-semibold tracking-tight", label === "Overdue" && "text-destructive")}>
              {label}
              <span className="text-sm font-normal text-muted-foreground tabular-nums">{items.length}</span>
            </h2>
            {list(items)}
          </section>
        );
      })}
    </div>
  );
}
