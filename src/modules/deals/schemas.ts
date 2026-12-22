import { z } from "zod";
import { CURRENCIES, parseMoney } from "@/lib/money";
import { hasChanges, optionalDate, optionalId, optionalText, requiredText } from "@/lib/validation";

const fields = {
  name: requiredText(120, "Enter a name for the deal."),
  /** A decimal string such as "1200.50". A JSON number would pass through floating point on the way here. */
  value: z.string("Enter an amount.").transform((value, ctx) => {
    const minor = parseMoney(value);
    if (minor !== null) return minor;
    ctx.addIssue({ code: "custom", message: "Enter an amount like 1200 or 1200.50." });
    return z.NEVER;
  }),
  currency: z.enum(CURRENCIES, "Choose a currency."),
  contactId: optionalId("Choose a contact from the list."),
  companyId: optionalId("Choose a company from the list."),
  ownerUserId: optionalId("Choose someone on your team."),
  expectedCloseOn: optionalDate,
};

export const createDealSchema = z.object(fields);
export const updateDealSchema = createDealSchema.partial().refine(hasChanges, "Send at least one field.");
/** `fromStageId` is where the sender believes the deal is, so a move based on an old screen can be refused. */
export const moveDealSchema = z.object({ fromStageId: z.uuid(), toStageId: z.uuid(), lostReason: optionalText(200) });

/** Suggestions. The API accepts any short text, so a list that changes never makes old deals invalid. */
export const LOST_REASONS = ["Price too high", "Chose a competitor", "No budget", "Bad timing", "Stopped replying", "Missing a feature"] as const;

export type CreateDealInput = z.output<typeof createDealSchema>;
export type UpdateDealInput = z.output<typeof updateDealSchema>;
export type MoveDealInput = z.output<typeof moveDealSchema>;

/** The open stages in order. Ones with an ID are kept or renamed, ones without are added, missing ones are removed. */
export const updateStagesSchema = z.object({
  stages: z
    .array(z.object({ id: z.uuid().optional(), name: requiredText(40, "Give every stage a name.") }))
    .min(1, "Keep at least one stage.")
    .max(10, "Use 10 stages or fewer.")
    .refine((stages) => new Set(stages.map(({ name }) => name.toLowerCase())).size === stages.length, "Give each stage a different name."),
});
export type UpdateStagesInput = z.output<typeof updateStagesSchema>;
