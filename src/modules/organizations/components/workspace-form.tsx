"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { CURRENCIES } from "@/lib/money";
import { apiRequest, type ApiFailure } from "@/lib/api-client";

export function WorkspaceForm({ slug, name, currency }: { slug: string; name: string; currency: string }) {
  const router = useRouter();
  const [failure, setFailure] = useState<Partial<ApiFailure>>({});
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setFailure({});
    const result = await apiRequest("PATCH", `/api/organizations/${slug}`, Object.fromEntries(form));
    setPending(false);
    if (result.error) {
      setFailure(result.error);
      return;
    }
    toast.success("Workspace saved");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-sm">
      <FieldGroup>
        <TextField name="name" label="Workspace name" defaultValue={name} error={failure.fieldErrors?.name?.[0]} />
        <Field>
          <FieldLabel htmlFor="currency">Currency</FieldLabel>
          <NativeSelect id="currency" name="currency" defaultValue={currency} className="w-full [&_select]:h-9" aria-describedby="currency-hint">
            {CURRENCIES.map((value) => <NativeSelectOption key={value} value={value}>{value}</NativeSelectOption>)}
          </NativeSelect>
          <FieldDescription id="currency-hint">Suggested for new deals. Deals you already have keep theirs.</FieldDescription>
        </Field>
        {failure.message && !failure.fieldErrors && <FieldError>{failure.message}</FieldError>}
        <Button type="submit" className="self-start" disabled={pending}>
          {pending ? "Saving…" : "Save workspace"}
        </Button>
      </FieldGroup>
    </form>
  );
}
