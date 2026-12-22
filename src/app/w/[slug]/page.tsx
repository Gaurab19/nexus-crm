import { ArrowRightIcon, Building2Icon, ContactIcon, PlusIcon, TrophyIcon, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, linkClass, PageHeader, Panel } from "@/components/page";
import { linkButton } from "@/components/link-button";
import { formatDate } from "@/lib/format";
import { emailEnabled } from "@/lib/email/send";
import { formatTotals, type Total } from "@/lib/money";
import { ActivityFeed } from "@/modules/activities/components/activity-feed";
import { listActivities } from "@/modules/activities/service";
import { VerifyEmailBanner } from "@/modules/auth/components/verify-email-banner";
import { requireUser } from "@/modules/auth/session";
import { listContacts } from "@/modules/contacts/service";
import { PipelineChart } from "@/modules/dashboard/components/pipeline-chart";
import { getDashboard } from "@/modules/dashboard/service";
import { GettingStarted } from "@/modules/onboarding/components/getting-started";
import { requireWorkspace } from "@/modules/organizations/context";
import { can } from "@/modules/organizations/permissions";
import { listMembers } from "@/modules/organizations/service";
import { TaskList } from "@/modules/tasks/components/task-list";
import { today } from "@/modules/tasks/components/task-panel";
import { listTasks } from "@/modules/tasks/service";

export const metadata: Metadata = { title: "Dashboard" };

const CARD = "flex min-w-0 flex-col gap-1 rounded-2xl border bg-card p-5 shadow-xs outline-none transition-colors hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50";

function Stat({ icon: Icon, label, value, href }: { icon: LucideIcon; label: string; value: number; href: string }) {
  return (
    <Link href={href} className={CARD}>
      <span className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
        {label}
        <Icon className="size-4 text-primary" aria-hidden />
      </span>
      <span className="text-3xl font-semibold tracking-tight tabular-nums">{value}</span>
    </Link>
  );
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export default async function DashboardPage({ params }: PageProps<"/w/[slug]">) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const [summary, activities, recent, tasks, members] = await Promise.all([
    getDashboard(context),
    listActivities(context, {}, 8),
    listContacts(context, {}),
    listTasks(context, { assigneeUserId: context.userId, limit: 5 }),
    listMembers(context),
  ]);
  const user = await requireUser(`/w/${slug}`);
  const base = `/w/${slug}`;

  const openDeals = summary.stages.reduce((total, stage) => total + stage.deals, 0);
  const openTotals = new Map<string, number>();
  for (const { currency, minor } of summary.stages) {
    if (currency) openTotals.set(currency, (openTotals.get(currency) ?? 0) + minor);
  }
  const pipeline: Total[] = [...openTotals].map(([currency, minor]) => ({ currency, minor })).sort((a, b) => b.minor - a.minor);
  const totalDeals = openDeals + summary.won.reduce((total, row) => total + row.deals, 0);
  const steps = [
    { label: "Add a company", detail: "Someone you sell to.", href: `${base}/companies/new`, done: summary.companies > 0 },
    { label: "Add a contact", detail: "A person who works there.", href: `${base}/contacts/new`, done: summary.contacts > 0 },
    { label: "Add a deal", detail: "What you hope to sell them.", href: `${base}/deals/new`, done: totalDeals > 0 },
    { label: "Invite a teammate", detail: "Work on it together.", href: `${base}/members`, done: members.length > 1 },
  ];
  const isNew = steps.slice(0, 3).some(({ done }) => !done);
  const isEmpty = steps.slice(0, 3).every(({ done }) => !done);
  const wonDeals = summary.won.reduce((total, row) => total + row.deals, 0);

  return (
    <>
      {emailEnabled && !user.emailVerified && <VerifyEmailBanner email={user.email} />}
      <PageHeader
        title={context.organization.name}
        description="What's moving, and what needs you next."
        actions={
          <>
            <Link href={`${base}/contacts/new`} className={linkButton({ variant: "outline" })}><PlusIcon />Add contact</Link>
            <Link href={`${base}/deals/new`} className={linkButton()}><PlusIcon />Add deal</Link>
          </>
        }
      />
      {isNew && <GettingStarted slug={slug} steps={steps} offerSampleData={isEmpty && can(context.role, "organization:update")} />}
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="flex min-w-0 flex-col gap-6 rounded-2xl border bg-card p-5 shadow-xs lg:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="text-sm text-muted-foreground">Open pipeline</h2>
              <p className="text-4xl font-semibold tracking-tight break-words tabular-nums">{formatTotals(pipeline)}</p>
              <p className="text-sm text-muted-foreground">{plural(openDeals, "open deal")}</p>
            </div>
            <Link href={`${base}/deals`} className={linkButton({ variant: "outline" })}>Open board<ArrowRightIcon /></Link>
          </div>
          <PipelineChart stages={summary.stages} />
        </section>
        <div className="grid grid-cols-2 gap-5">
          <Link href={`${base}/deals`} className="relative col-span-2 flex min-w-0 flex-col justify-between gap-8 overflow-hidden rounded-2xl border border-primary/20 bg-brand p-5 shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring">
            <TrophyIcon className="absolute -right-5 -bottom-6 size-36 stroke-1 text-primary/15" aria-hidden />
            <span className="text-sm text-muted-foreground">Won this month</span>
            <span className="flex flex-col gap-1">
              <span className="text-4xl font-semibold tracking-tight break-words tabular-nums">{formatTotals(summary.won)}</span>
              <span className="text-sm text-muted-foreground">{plural(wonDeals, "deal")}</span>
            </span>
          </Link>
          <Stat icon={ContactIcon} label="Contacts" value={summary.contacts} href={`${base}/contacts`} />
          <Stat icon={Building2Icon} label="Companies" value={summary.companies} href={`${base}/companies`} />
        </div>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
          <Panel title="Your next tasks" action={<Link href={`${base}/tasks`} className={linkButton({ variant: "ghost", size: "sm" })}>View all</Link>}>
            <TaskList slug={slug} tasks={tasks} today={today()} emptyText="Nothing to do right now." compact />
          </Panel>
          <Panel title="Recent activity"><ActivityFeed slug={slug} activities={activities} /></Panel>
        </div>
        <Panel title="New contacts" action={<Link href={`${base}/contacts`} className={linkButton({ variant: "ghost", size: "sm" })}>View all</Link>}>
          {recent.items.length ? (
            <ul className="flex flex-col gap-4 text-sm">
              {recent.items.slice(0, 5).map((contact) => (
                <li key={contact.id} className="flex items-center gap-3">
                  <Avatar name={contact.name} />
                  <div className="min-w-0">
                    <Link href={`${base}/contacts/${contact.id}`} className={linkClass}>{contact.name}</Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {[contact.companyName, formatDate(contact.createdAt)].filter(Boolean).join(", ")}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">People you add appear here.</p>
          )}
        </Panel>
      </div>
    </>
  );
}
