import { ListChecksIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader, Panel } from "@/components/page";
import { parseFilters } from "@/lib/page";
import { cn } from "@/lib/utils";
import { requireWorkspace } from "@/modules/organizations/context";
import { listMembers } from "@/modules/organizations/service";
import { TaskForm } from "@/modules/tasks/components/task-form";
import { TaskList } from "@/modules/tasks/components/task-list";
import { today } from "@/modules/tasks/components/task-panel";
import { taskListSchema } from "@/modules/tasks/schemas";
import { listTasks } from "@/modules/tasks/service";

export const metadata: Metadata = { title: "Tasks" };

const VIEWS = [
  { label: "My tasks", who: undefined, status: undefined },
  { label: "Everyone's", who: "everyone", status: undefined },
  { label: "Completed", who: "everyone", status: "done" },
] as const;

export default async function TasksPage({ params, searchParams }: PageProps<"/w/[slug]/tasks">) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const { who, status } = parseFilters(taskListSchema, await searchParams);
  const [tasks, members] = await Promise.all([
    listTasks(context, { status, assigneeUserId: who === "everyone" ? undefined : context.userId }),
    listMembers(context),
  ]);

  return (
    <>
      <PageHeader title="Tasks" description="What you've promised to do, soonest first." />
      <Panel title="New task">
        <TaskForm slug={slug} currentUserId={context.userId} members={members.map(({ userId, name }) => ({ value: userId, label: name }))} />
      </Panel>
      <nav aria-label="Task views" className="flex w-fit gap-1 rounded-xl bg-foreground/5 p-1">
        {VIEWS.map((view) => {
          const active = (view.who ?? "me") === (who ?? "me") && (view.status ?? "open") === (status ?? "open");
          const query = Object.fromEntries(Object.entries({ who: view.who, status: view.status }).filter(([, value]) => value));
          return (
            <Link
              key={view.label}
              href={{ pathname: `/w/${slug}/tasks`, query }}
              aria-current={active ? "page" : undefined}
              className={cn("rounded-lg px-3 py-1.5 text-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50", active && "bg-card font-medium text-foreground shadow-xs")}
            >
              {view.label}
            </Link>
          );
        })}
      </nav>
      {tasks.length && status !== "done" ? (
        <TaskList slug={slug} tasks={tasks} today={today()} emptyText="" grouped />
      ) : tasks.length ? (
        <div className="rounded-2xl border bg-card p-5 shadow-xs"><TaskList slug={slug} tasks={tasks} today={today()} emptyText="" /></div>
      ) : (
        <EmptyState icon={ListChecksIcon} title={status === "done" ? "Nothing completed yet" : "Nothing to do"}>
          {status === "done" ? "Tasks you tick off appear here." : "Add a task above when you promise someone something."}
        </EmptyState>
      )}
    </>
  );
}
