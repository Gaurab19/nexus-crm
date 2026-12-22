"use client";

import { MailIcon, PhoneIcon, StickyNoteIcon, UsersIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest } from "@/lib/api-client";
import { useTypedBeforeLoad } from "@/lib/typed-before-load";
import type { NoteKind } from "../schemas";

const NOTE_KIND_DETAILS = {
  note: { label: "Note", action: "Add note", icon: StickyNoteIcon, placeholder: "Anything worth remembering" },
  call: { label: "Call", action: "Log call", icon: PhoneIcon, placeholder: "What did you talk about? What did you agree on?" },
  meeting: { label: "Meeting", action: "Log meeting", icon: UsersIcon, placeholder: "Who was there? What was decided?" },
  email: { label: "Email", action: "Log email", icon: MailIcon, placeholder: "What did you write about?" },
} as const;

export function NoteForm({ endpoint }: { endpoint: string }) {
  const router = useRouter();
  const [kind, setKind] = useState<NoteKind>("note");
  const [body, setBody] = useState("");
  const bodyRef = useTypedBeforeLoad(setBody);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const { action, placeholder } = NOTE_KIND_DETAILS[kind];

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const result = await apiRequest("POST", endpoint, { kind, body });
    setPending(false);
    if (result.error) {
      setError(result.error.fieldErrors?.body?.[0] ?? result.error.message);
      return;
    }
    setBody("");
    toast.success(kind === "note" ? "Note added" : `${NOTE_KIND_DETAILS[kind].label} logged`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col items-start gap-3">
      <fieldset className="flex flex-wrap gap-1.5">
        <legend className="sr-only">What happened?</legend>
        {Object.entries(NOTE_KIND_DETAILS).map(([value, { label, icon: Icon }]) => (
          <label key={value} className="flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-sm text-muted-foreground transition-colors hover:bg-muted has-checked:border-primary/40 has-checked:bg-primary/10 has-checked:font-medium has-checked:text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
            <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value as NoteKind)} className="sr-only" />
            <Icon className="size-3.5" aria-hidden />
            {label}
          </label>
        ))}
      </fieldset>
      <Textarea ref={bodyRef} aria-label={`New ${kind}`} placeholder={placeholder} value={body} onChange={(event) => setBody(event.target.value)} aria-invalid={error ? true : undefined} />
      {error && <FieldError>{error}</FieldError>}
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : action}</Button>
    </form>
  );
}
