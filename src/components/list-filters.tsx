"use client";

import { SearchIcon, XIcon } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { useState } from "react";
import { linkButton } from "@/components/link-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useTypedBeforeLoad } from "@/lib/typed-before-load";

/** Editable, but follows the URL when that changes: after "Clear", the back button or a click on a tag. */
function useFollowing(value: string) {
  const [current, setCurrent] = useState(value);
  const [previous, setPrevious] = useState(value);
  if (value !== previous) {
    setPrevious(value);
    setCurrent(value);
  }
  return [current, setCurrent] as const;
}

/** Applies as soon as it changes. */
export function FilterSelect({ name, label, value = "", options }: { name: string; label: string; value?: string; options: { value: string; label: string }[] }) {
  const [current, setCurrent] = useFollowing(value);
  return (
    <NativeSelect
      className="[&_select]:bg-card dark:[&_select]:bg-input/30"
      name={name}
      value={current}
      aria-label={label}
      onChange={(event) => {
        setCurrent(event.target.value);
        event.target.form?.requestSubmit();
      }}
    >
      {options.map((option) => <NativeSelectOption key={option.value} value={option.value}>{option.label}</NativeSelectOption>)}
    </NativeSelect>
  );
}

/** Filters live in the URL, so they survive a reload and can be shared. */
export function ListFilters({ basePath, searchLabel, q = "", archived, filtered, children }: {
  basePath: string;
  searchLabel: string;
  q?: string;
  archived?: string;
  filtered: boolean;
  children?: React.ReactNode;
}) {
  const [query, setQuery] = useFollowing(q);
  const queryRef = useTypedBeforeLoad(setQuery);
  return (
    <Form action={basePath} className="flex flex-wrap items-center gap-2" role="search">
      <div className="flex w-full gap-2 sm:w-auto">
        <div className="relative flex-1 sm:w-80">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input ref={queryRef} name="q" type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label={searchLabel} placeholder={searchLabel} className="bg-card pl-8 dark:bg-input/30" />
        </div>
        <Button type="submit" variant="outline">Search</Button>
      </div>
      {children}
      <FilterSelect name="archived" label="Status" value={archived} options={[{ value: "", label: "Active" }, { value: "1", label: "Archived" }]} />
      {filtered && <Link href={basePath} className={linkButton({ variant: "ghost" })}><XIcon />Clear</Link>}
    </Form>
  );
}
