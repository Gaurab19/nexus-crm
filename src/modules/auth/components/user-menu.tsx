"use client";

import { ChartColumnIcon, LogOutIcon, MoonIcon, SettingsIcon, SunIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Avatar } from "@/components/page";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authClient } from "../auth-client";

async function signOut() {
  const { error } = await authClient.signOut();
  if (error) {
    toast.error("Couldn't sign you out. Try again.");
    return;
  }
  // A full page load clears private pages from the router's in-memory cache.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/sign-in");
}

export function UserMenu({ slug, name, email }: { slug: string; name: string; email: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="lg" className="max-w-52 justify-start px-2 md:w-full" />}
        aria-label={`Account menu for ${name}`}
      >
        <Avatar name={name} className="size-6" />
        <span className="hidden truncate sm:inline">{name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate">{email}</DropdownMenuLabel>
          {/* The phone navigation has no room for these. */}
          <DropdownMenuItem className="md:hidden" render={<Link href={`/w/${slug}/reports`} />}><ChartColumnIcon />Reports</DropdownMenuItem>
          <DropdownMenuItem className="md:hidden" render={<Link href={`/w/${slug}/members`} />}><UsersIcon />Team</DropdownMenuItem>
          <DropdownMenuItem className="md:hidden" render={<Link href={`/w/${slug}/settings`} />}><SettingsIcon />Settings</DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme(dark ? "light" : "dark")}>
            {dark ? <SunIcon /> : <MoonIcon />}
            {dark ? "Light mode" : "Dark mode"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={signOut}>
            <LogOutIcon />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
