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
import type { Role } from "../permissions";

export function InviteForm({ slug, roles }: { slug: string; roles: Role[] }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    setPending(true);
    setError(undefined);
    const result = await apiRequest("POST", `/api/organizations/${slug}/invitations`, body);
    setPending(false);
    router.refresh();
    if (result.error) {
      setError(Object.values(result.error.fieldErrors ?? {})[0]?.[0] ?? result.error.message);
      return;
    }
    toast.success(`Invitation sent to ${body.email}`);
    form.reset();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Input name="email" type="email" aria-label="Email to invite" placeholder="colleague@company.com" autoComplete="off" className="min-w-0 flex-1 basis-60" aria-invalid={error ? true : undefined} />
        <NativeSelect name="role" defaultValue="member" aria-label="Role">
          {roles.map((role) => <NativeSelectOption key={role} value={role}>{capitalize(role)}</NativeSelectOption>)}
        </NativeSelect>
        <Button type="submit" disabled={pending}>{pending ? "Sending…" : "Send invitation"}</Button>
      </div>
      {error && <FieldError>{error}</FieldError>}
    </form>
  );
}
