import { Logo } from "@/components/logo";
import { requireUser } from "@/modules/auth/session";
import { CommandMenu } from "@/modules/search/components/command-menu";
import { countMyOpenTasks } from "@/modules/tasks/service";
import { UserMenu } from "@/modules/auth/components/user-menu";
import { WorkspaceNav } from "@/modules/organizations/components/workspace-nav";
import { WorkspaceSwitcher } from "@/modules/organizations/components/workspace-switcher";
import { requireWorkspace } from "@/modules/organizations/context";
import { listOrganizations } from "@/modules/organizations/service";

/** Loads what the frame displays. It doesn't protect the pages inside it: each page checks access itself (ADR-3). */
export default async function WorkspaceLayout({ children, params }: LayoutProps<"/w/[slug]">) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const { organization } = context;
  const user = await requireUser(`/w/${slug}`);
  const [organizations, openTasks] = await Promise.all([listOrganizations(user.id), countMyOpenTasks(context)]);
  const workspaces = organizations.map(({ slug, name }) => ({ slug, name }));

  return (
    <div className="flex min-h-dvh flex-col bg-canvas md:flex-row">
      <aside className="z-20 flex flex-col gap-4 bg-sidebar p-2 max-md:border-b md:border-r max-md:sticky max-md:top-0 md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:p-3">
        <div className="flex items-center gap-1 md:flex-col md:items-stretch md:gap-3">
          <Logo className="hidden px-2 pt-2 pb-1 text-primary md:flex" />
          <div className="min-w-0 flex-1">
            <WorkspaceSwitcher current={{ slug: organization.slug, name: organization.name }} workspaces={workspaces} />
          </div>
          <CommandMenu slug={slug} />
          <div className="md:hidden">
            <UserMenu slug={slug} name={user.name} email={user.email} />
          </div>
        </div>
        <WorkspaceNav slug={slug} openTasks={openTasks} />
        <div className="mt-auto hidden border-t pt-3 md:block">
          <UserMenu slug={slug} name={user.name} email={user.email} />
        </div>
      </aside>
      <main className="mx-auto flex w-full min-w-0 max-w-[90rem] flex-1 flex-col gap-6 p-4 pb-28 md:p-8">{children}</main>
    </div>
  );
}
