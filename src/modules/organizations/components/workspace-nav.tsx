"use client";

import { Building2Icon, ContactIcon, ChartColumnIcon, KanbanIcon, LayoutDashboardIcon, ListChecksIcon, SettingsIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function WorkspaceNav({ slug, openTasks }: { slug: string; openTasks: number }) {
  const pathname = usePathname();
  const items = [
    { href: `/w/${slug}`, label: "Dashboard", icon: LayoutDashboardIcon },
    { href: `/w/${slug}/tasks`, label: "Tasks", icon: ListChecksIcon, badge: openTasks },
    { href: `/w/${slug}/contacts`, label: "Contacts", icon: ContactIcon },
    { href: `/w/${slug}/companies`, label: "Companies", icon: Building2Icon },
    { href: `/w/${slug}/deals`, label: "Deals", icon: KanbanIcon },
    { href: `/w/${slug}/reports`, label: "Reports", icon: ChartColumnIcon, inMenuOnPhones: true },
    { href: `/w/${slug}/members`, label: "Team", icon: UsersIcon, inMenuOnPhones: true },
    { href: `/w/${slug}/settings`, label: "Settings", icon: SettingsIcon, inMenuOnPhones: true },
  ];

  return (
    <nav
      aria-label="Workspace"
      className="grid grid-cols-5 gap-1 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:border-t max-md:bg-sidebar max-md:p-1.5 max-md:pb-[max(0.375rem,env(safe-area-inset-bottom))] md:flex md:flex-col"
    >
      {items.map(({ href, label, icon: Icon, badge, inMenuOnPhones }) => {
        // The dashboard is a prefix of every other page, so only it needs an exact match.
        const active = pathname === href || (href !== items[0].href && pathname.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex min-w-0 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-muted-foreground outline-none transition-colors hover:bg-sidebar-accent/60 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
              "max-md:flex-col max-md:gap-1 max-md:px-0 max-md:py-1.5 max-md:text-[0.6875rem]",
              inMenuOnPhones && "max-md:hidden",
              active && "bg-sidebar-accent font-medium text-foreground",
            )}
          >
            <Icon className={cn("size-[1.125rem] shrink-0", active && "text-primary")} aria-hidden />
            {label}
            {badge ? (
              <span className="rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums max-md:absolute max-md:top-0.5 max-md:left-1/2 max-md:ml-1 max-md:text-[0.625rem] md:ml-auto">
                {badge}
                <span className="sr-only"> open for you</span>
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
