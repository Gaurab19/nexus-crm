import { z } from "zod";
import { CURRENCIES } from "@/lib/money";
import { hasChanges } from "@/lib/validation";

const name = z
  .string("Enter a name.")
  .trim()
  .min(1, "Enter a name.")
  .max(80, "Use 80 characters or fewer.");

const slug = z
  .string("Enter a workspace URL.")
  .min(3, "Use at least 3 characters.")
  .max(48, "Use 48 characters or fewer.")
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens.");

export const createOrganizationSchema = z.object({ name, slug });
export const updateOrganizationSchema = z
  .object({ name, currency: z.enum(CURRENCIES, "Choose a currency.") })
  .partial()
  .refine(hasChanges, "Send at least one field.");

export type CreateOrganizationInput = z.output<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.output<typeof updateOrganizationSchema>;

/** Suggests a workspace URL from a name. The result may still be too short, so validate it. */
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 48)
    .replace(/^-+|-+$/g, "");
}

/** Ownership is given to an existing member, never sent to an email address. */
export const INVITE_ROLES = ["member", "admin"] as const;
export const createInvitationSchema = z.object({
  email: z.string("Enter an email address.").trim().toLowerCase().pipe(z.email("Enter a valid email address.").max(254)),
  role: z.enum(INVITE_ROLES, "Choose a role."),
});
export const acceptInvitationSchema = z.object({ token: z.string().min(1).max(200) });
export const updateMemberSchema = z.object({ role: z.enum(["owner", "admin", "member"], "Choose a role.") });

export type CreateInvitationInput = z.output<typeof createInvitationSchema>;
