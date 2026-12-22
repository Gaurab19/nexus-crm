import { z } from "zod";
import { normalizePhone } from "./phone";

/** Optional text. Missing stays undefined ("leave unchanged"); blank becomes null ("clear it"). */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .transform((value) => value || null)
    .nullable()
    .optional();

export const requiredText = (max: number, message: string) =>
  z.string(message).trim().min(1, message).max(max, `Use ${max} characters or fewer.`);

const blankToNull = (value: unknown) => (typeof value === "string" && value.trim() === "" ? null : value);
const blankToUndefined = (value: unknown) => (value === "" ? undefined : value);

export const optionalId = (message: string) => z.preprocess(blankToNull, z.uuid(message).nullable().optional());
export const optionalEmail = z.preprocess(
  blankToNull,
  z.string().trim().pipe(z.email("Enter a valid email address.").max(254)).nullable().optional(),
);
export const optionalPhone = z.preprocess(
  blankToNull,
  z
    .string()
    .transform((value, ctx) => {
      const phone = normalizePhone(value);
      if (phone) return phone;
      ctx.addIssue({ code: "custom", message: "Enter a 10-digit phone number, such as 9812345678." });
      return z.NEVER;
    })
    .nullable()
    .optional(),
);
/** Tags, given as "vip, partner" or as a list. Case-insensitive duplicates are dropped. */
export const optionalTags = z
  .union([z.string().transform((value) => value.split(",")), z.array(z.string())])
  .transform((values) => {
    const unique = new Map<string, string>();
    for (const value of values.map((item) => item.trim()).filter(Boolean)) {
      if (!unique.has(value.toLowerCase())) unique.set(value.toLowerCase(), value);
    }
    return [...unique.values()];
  })
  .pipe(z.array(z.string().max(30, "Keep each tag to 30 characters.")).max(10, "Use 10 tags or fewer."))
  .optional();
export const optionalDate = z.preprocess(blankToNull, z.iso.date("Enter a valid date.").nullable().optional());
export const optionalChoice = <const T extends readonly [string, ...string[]]>(options: T) =>
  z.preprocess(blankToNull, z.enum(options, "Choose one of the options.").nullable().optional());

/**
 * Only http and https are accepted. This value becomes a link, and `javascript:` in a link would run code in the
 * browser of every colleague who clicks it.
 */
export const optionalWebsite = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    if (!trimmed) return null;
    return /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  },
  z
    .url({ protocol: /^https?$/, hostname: z.regexes.domain, error: "Enter a web address, such as example.com." })
    .max(300)
    .nullable()
    .optional(),
);

/** Query parameters shared by every list. */
export const listQuery = {
  q: z.preprocess(blankToUndefined, z.string().trim().max(100).optional()),
  archived: z.preprocess(blankToUndefined, z.literal("1").optional()),
  cursor: z.preprocess(blankToUndefined, z.uuid().optional()),
};
export const optionalFilter = <const T extends readonly [string, ...string[]]>(options: T) =>
  z.preprocess(blankToUndefined, z.enum(options).optional());

export const archivedSchema = z.object({ archived: z.boolean() });

export const hasChanges = (value: object) => Object.values(value).some((item) => item !== undefined);
