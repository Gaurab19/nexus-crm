"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { z } from "zod";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { apiRequest, type ApiFailure } from "@/lib/api-client";
import { useTypedBeforeLoad } from "@/lib/typed-before-load";
import { createOrganizationSchema, slugify } from "../schemas";

export function CreateOrganizationForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const nameRef = useTypedBeforeLoad(setName);
  // Until someone edits the URL themselves, it follows the name.
  const [customSlug, setCustomSlug] = useState<string>();
  const [failure, setFailure] = useState<Partial<ApiFailure>>({});
  const [pending, setPending] = useState(false);
  const slug = customSlug ?? slugify(name);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // The same schema runs on the server. Here it only saves a round trip.
    const input = createOrganizationSchema.safeParse({ name, slug });
    if (!input.success) {
      setFailure({ fieldErrors: z.flattenError(input.error).fieldErrors });
      return;
    }
    setPending(true);
    setFailure({});
    const result = await apiRequest<{ slug: string }>("POST", "/api/organizations", input.data);
    if (result.error) {
      setFailure(result.error);
      setPending(false);
      return;
    }
    router.push(`/w/${result.data.slug}`);
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <FieldGroup>
        <TextField
          ref={nameRef}
          name="name"
          label="Workspace name"
          description="Usually your company's name."
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={failure.fieldErrors?.name?.[0]}
          autoComplete="organization"
        />
        <TextField
          name="slug"
          label="Workspace URL"
          description="Lowercase letters, numbers and hyphens. This can't be changed later."
          value={slug}
          onChange={(event) => setCustomSlug(event.target.value)}
          error={failure.fieldErrors?.slug?.[0]}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        {failure.message && !failure.fieldErrors && <FieldError>{failure.message}</FieldError>}
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Creating workspace…" : "Create workspace"}
        </Button>
      </FieldGroup>
    </form>
  );
}
