"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { apiRequest } from "@/lib/api-client";
import { capitalize } from "@/lib/format";
import { PRIORITIES } from "../schemas";

/** One line, because a task that takes effort to write down doesn't get written down. */
export function TaskForm({ slug, members, currentUserId, contactId, dealId }: {
  slug: string;
  members: { value: string; label: string }[];
  currentUserId: string;
  contactId?: string;
  dealId?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [key, setKey] = useState(() => crypto.randomUUID());

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError(undefined);
    const body = { ...Object.fromEntries(new FormData(form)), contactId, dealId };
    const result = await apiRequest("POST", `/api/organizations/${slug}/tasks`, body, { "Idempotency-Key": key });
    setPending(false);
    if (result.error) {
      setError(Object.values(result.error.fieldErrors ?? {})[0]?.[0] ?? result.error.message);
      return;
    }
    form.reset();
    setKey(crypto.randomUUID());
    toast.success("Task added");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input name="title" aria-label="New task" placeholder="What needs doing?" autoComplete="off" aria-invalid={error ? true : undefined} />
        <Button type="submit" disabled={pending}>{pending ? "Adding…" : "Add task"}</Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Input name="dueOn" type="date" aria-label="Due date" className="h-7 w-auto text-[0.8rem] md:text-[0.8rem]" />
        <NativeSelect size="sm" name="priority" defaultValue="normal" aria-label="Priority">
          {PRIORITIES.map((priority) => <NativeSelectOption key={priority} value={priority}>{capitalize(priority)} priority</NativeSelectOption>)}
        </NativeSelect>
        <NativeSelect size="sm" name="assigneeUserId" defaultValue={currentUserId} aria-label="Assign to">
          <NativeSelectOption value="">Nobody</NativeSelectOption>
          {members.map(({ value, label }) => <NativeSelectOption key={value} value={value}>{value === currentUserId ? `${label} (you)` : label}</NativeSelectOption>)}
        </NativeSelect>
      </div>
      {error && <FieldError>{error}</FieldError>}
    </form>
  );
}
