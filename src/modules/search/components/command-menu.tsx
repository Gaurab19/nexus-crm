"use client";

import { Building2Icon, ContactIcon, KanbanIcon, PlusIcon, SearchIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Command, CommandDialog, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { apiRequest } from "@/lib/api-client";
import type { SearchResults } from "../service";

const GROUPS = [
  { key: "contacts", label: "Contacts", icon: ContactIcon },
  { key: "companies", label: "Companies", icon: Building2Icon },
  { key: "deals", label: "Deals", icon: KanbanIcon },
] as const;

const ACTIONS = [
  { label: "Add contact", path: "contacts/new" },
  { label: "Add company", path: "companies/new" },
  { label: "Add deal", path: "deals/new" },
];

export function CommandMenu({ slug }: { slug: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>();
  const [error, setError] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Replies can arrive out of order. Only the newest request may change what is shown.
  const latest = useRef(0);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  function handleQuery(value: string) {
    setQuery(value);
    setError(undefined);
    setResults(undefined);
    clearTimeout(timer.current);
    const id = ++latest.current;
    const q = value.trim();
    if (q.length < 2) return;
    timer.current = setTimeout(async () => {
      const reply = await apiRequest<SearchResults>("GET", `/api/organizations/${slug}/search?q=${encodeURIComponent(q)}`);
      if (id !== latest.current) return;
      if (reply.error) setError(reply.error.message);
      else setResults(reply.data);
    }, 200);
  }

  function go(path: string) {
    setOpen(false);
    handleQuery("");
    router.push(`/w/${slug}/${path}`);
  }

  const searching = query.trim().length >= 2;
  const isEmpty = results && GROUPS.every(({ key }) => results[key].length === 0);
  const message = error ?? (searching ? (!results ? "Searching…" : isEmpty ? `Nothing found for “${query.trim()}”.` : undefined) : undefined);

  return (
    <>
      <Button variant="outline" className="relative justify-start text-muted-foreground max-md:border-transparent max-md:bg-transparent md:w-full" onClick={() => setOpen(true)}>
        <SearchIcon />
        <span className="max-md:sr-only">Search</span>
        <kbd className="ml-auto hidden font-sans text-xs md:inline">⌘K</kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Find contacts, companies and deals">
        {/* The server does the matching, so cmdk's own filter is off. */}
        <Command shouldFilter={false}>
          <CommandInput value={query} onValueChange={handleQuery} placeholder="Search contacts, companies and deals" />
          <CommandList>
            <p role="status" className={message ? "px-4 py-6 text-center text-sm text-muted-foreground" : "sr-only"}>{message}</p>
            {!searching && (
              <CommandGroup heading="Quick actions">
                {ACTIONS.map(({ label, path }) => (
                  <CommandItem key={path} value={path} onSelect={() => go(path)}><PlusIcon />{label}</CommandItem>
                ))}
              </CommandGroup>
            )}
            {results && GROUPS.map(({ key, label, icon: Icon }) => results[key].length > 0 && (
              <CommandGroup key={key} heading={label}>
                {results[key].map((item) => (
                  <CommandItem key={item.id} value={item.id} onSelect={() => go(`${key}/${item.id}`)}>
                    <Icon />
                    <span className="truncate">{item.name}</span>
                    <span className="truncate text-muted-foreground">{item.detail}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
