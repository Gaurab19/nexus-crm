"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { apiRequest } from "@/lib/api-client";
import { capitalize } from "@/lib/format";
import { ROLES, type Role } from "../permissions";

export function RoleSelect({ slug, userId, name, role }: { slug: string; userId: string; name: string; role: Role }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const next = event.target.value;
    setPending(true);
    const { error } = await apiRequest("PATCH", `/api/organizations/${slug}/members/${userId}`, { role: next });
    setPending(false);
    if (error) toast.error(error.message);
    else toast.success(`${name} is now ${next === "member" ? "a member" : `an ${next}`}`);
    router.refresh();
  }

  // Controlled by the server's value, so a refused change shows the old role again.
  return (
    <NativeSelect size="sm" value={role} onChange={handleChange} disabled={pending} aria-label={`Role of ${name}`}>
      {ROLES.map((option) => <NativeSelectOption key={option} value={option}>{capitalize(option)}</NativeSelectOption>)}
    </NativeSelect>
  );
}
