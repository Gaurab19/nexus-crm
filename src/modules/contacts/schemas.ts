import { z } from "zod";
import {
  hasChanges,
  listQuery,
  optionalChoice,
  optionalEmail,
  optionalFilter,
  optionalId,
  optionalPhone,
  optionalTags,
  optionalText,
  requiredText,
} from "@/lib/validation";

export const LEAD_SOURCES = ["website", "referral", "event", "outreach", "advertising", "other"] as const;

export const createContactSchema = z.object({
  name: requiredText(120, "Enter the contact's name."),
  email: optionalEmail,
  phone: optionalPhone,
  jobTitle: optionalText(80),
  leadSource: optionalChoice(LEAD_SOURCES),
  companyId: optionalId("Choose a company from the list."),
  tags: optionalTags,
});
export const updateContactSchema = createContactSchema.partial().refine(hasChanges, "Send at least one field.");
export const contactListSchema = z.object({
  ...listQuery,
  source: optionalFilter(LEAD_SOURCES),
  tag: z.preprocess((value) => (value === "" ? undefined : value), z.string().max(30).optional()),
  companyId: z.uuid().optional(),
});
export const NOTE_KINDS = ["note", "call", "meeting", "email"] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];
export const createNoteSchema = z.object({ kind: z.enum(NOTE_KINDS, "Choose what happened.").default("note"), body: requiredText(5000, "Write something first.") });

export type CreateContactInput = z.output<typeof createContactSchema>;
export type UpdateContactInput = z.output<typeof updateContactSchema>;
export type ContactFilters = z.output<typeof contactListSchema>;
