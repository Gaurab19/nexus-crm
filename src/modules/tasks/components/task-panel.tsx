import { Panel } from "@/components/page";
import type { WorkspaceContext } from "@/modules/organizations/context";
import { listMembers } from "@/modules/organizations/service";
import { listTasks } from "../service";
import { TaskForm } from "./task-form";
import { TaskList } from "./task-list";

export const today = () => new Date().toISOString().slice(0, 10);

/** Open tasks for one contact or deal, with a form to add another. */
export async function TaskPanel({ context, link }: { context: WorkspaceContext; link: { contactId: string } | { dealId: string } }) {
  const [tasks, members] = await Promise.all([listTasks(context, link), listMembers(context)]);
  const { slug } = context.organization;
  return (
    <Panel title="Tasks">
      <div className="flex flex-col gap-5">
        <TaskForm slug={slug} currentUserId={context.userId} members={members.map(({ userId, name }) => ({ value: userId, label: name }))} {...link} />
        <TaskList slug={slug} tasks={tasks} today={today()} emptyText="No open tasks here." />
      </div>
    </Panel>
  );
}
