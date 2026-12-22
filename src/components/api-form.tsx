"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState } from "react";
import { toast } from "sonner";
import { TextField } from "@/components/text-field";
import { linkButton } from "@/components/link-button";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { apiRequest, type ApiFailure } from "@/lib/api-client";

const ErrorsContext = createContext<Record<string, string[] | undefined>>({});
export const useFieldError = (name: string) => useContext(ErrorsContext)[name]?.[0];

/** Sends its fields to our API as JSON and shows each error beside the field it belongs to. */
export function ApiForm({ method, endpoint, detailPath, cancelPath, submitLabel, successMessage, children }: {
  method: "POST" | "PATCH";
  endpoint: string;
  /** On success, opens `${detailPath}/${id}`. */
  detailPath: string;
  cancelPath: string;
  submitLabel: string;
  successMessage: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [failure, setFailure] = useState<Partial<ApiFailure>>({});
  const [pending, setPending] = useState(false);
  // One key for as long as this form is open. If the reply is lost and someone presses the button again, the server
  // recognises the request instead of creating a second record.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    setFailure({});
    const result = await apiRequest<{ id: string }>(method, endpoint, body, method === "POST" ? { "Idempotency-Key": idempotencyKey } : undefined);
    if (result.error) {
      setFailure(result.error);
      setPending(false);
      return;
    }
    toast.success(successMessage);
    router.push(`${detailPath}/${result.data.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-3xl rounded-2xl border bg-card p-5 shadow-xs md:p-7">
      <ErrorsContext value={failure.fieldErrors ?? {}}>
        <FieldGroup>
          {/* The first field is the name. It gets a row of its own, and the others pair up. */}
          <div className="grid items-start gap-5 sm:grid-cols-2 sm:[&>*:first-child]:col-span-2">{children}</div>
          {failure.message && <FieldError>{failure.message}</FieldError>}
          <div className="flex gap-2 border-t pt-5">
            <Button type="submit" size="lg" disabled={pending}>{pending ? "Saving…" : submitLabel}</Button>
            <Link href={cancelPath} className={linkButton({ variant: "ghost", size: "lg" })}>Cancel</Link>
          </div>
        </FieldGroup>
      </ErrorsContext>
    </form>
  );
}

export function FormText(props: React.ComponentProps<typeof TextField>) {
  return <TextField autoComplete="off" {...props} error={useFieldError(props.name)} />;
}

export function FormSelect({ name, label, options, defaultValue, emptyLabel }: {
  name: string;
  label: string;
  options: { value: string; label: string }[];
  defaultValue?: string | null;
  /** Leave out if a choice is required. */
  emptyLabel?: string;
}) {
  const error = useFieldError(name);
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <NativeSelect id={name} name={name} defaultValue={defaultValue ?? ""} className="w-full [&_select]:h-9" aria-invalid={error ? true : undefined} aria-describedby={error ? `${name}-error` : undefined}>
        {emptyLabel && <NativeSelectOption value="">{emptyLabel}</NativeSelectOption>}
        {options.map((option) => (
          <NativeSelectOption key={option.value} value={option.value}>{option.label}</NativeSelectOption>
        ))}
      </NativeSelect>
      {error && <FieldError id={`${name}-error`}>{error}</FieldError>}
    </Field>
  );
}
