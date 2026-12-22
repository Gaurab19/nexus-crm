"use client";

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/api-client";
import type { Stage } from "../rules";

type Row = { key: string; id?: string; name: string };

export function StageEditor({ slug, stages }: { slug: string; stages: { id: string; name: string }[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => stages.map((stage) => ({ ...stage, key: stage.id })));
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  function move(index: number, by: -1 | 1) {
    const next = [...rows];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setRows(next);
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const result = await apiRequest<{ stages: Stage[] }>("PUT", `/api/organizations/${slug}/pipeline`, { stages: rows.map(({ id, name }) => ({ id, name })) });
    setPending(false);
    if (result.error) {
      setError(result.error.fieldErrors?.stages?.[0] ?? result.error.message);
      return;
    }
    // New stages now have IDs. Without them, saving again would add those stages a second time.
    setRows(result.data.stages.filter(({ kind }) => kind === "open").map(({ id, name }) => ({ id, name, key: id })));
    toast.success("Stages saved");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-md">
      {/* Locked while saving, because the reply replaces the rows. */}
      <fieldset disabled={pending} className="flex flex-col gap-3">
        <ol className="flex flex-col gap-2">
          {rows.map((row, index) => (
            <li key={row.key} className="flex items-center gap-1">
              <Input
                value={row.name}
                aria-label={`Stage ${index + 1}`}
                onChange={(event) => setRows(rows.map((item) => (item.key === row.key ? { ...item, name: event.target.value } : item)))}
              />
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Move ${row.name || "stage"} up`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUpIcon /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Move ${row.name || "stage"} down`} disabled={index === rows.length - 1} onClick={() => move(index, 1)}><ArrowDownIcon /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${row.name || "stage"}`} disabled={rows.length === 1} onClick={() => setRows(rows.filter(({ key }) => key !== row.key))}><XIcon /></Button>
            </li>
          ))}
        </ol>
        <p className="text-sm text-muted-foreground">Won and Lost always come last.</p>
        {error && <FieldError>{error}</FieldError>}
        <div className="flex gap-2">
          <Button type="submit">{pending ? "Saving…" : "Save stages"}</Button>
          <Button type="button" variant="outline" disabled={rows.length >= 10} onClick={() => setRows([...rows, { key: crypto.randomUUID(), name: "" }])}><PlusIcon />Add stage</Button>
        </div>
      </fieldset>
    </form>
  );
}
