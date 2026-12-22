import { z } from "zod";
import { hasChanges, listQuery, optionalChoice, optionalText, optionalWebsite, requiredText } from "@/lib/validation";

export const COMPANY_SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"] as const;

export const createCompanySchema = z.object({
  name: requiredText(120, "Enter the company's name."),
  industry: optionalText(80),
  website: optionalWebsite,
  size: optionalChoice(COMPANY_SIZES),
  address: optionalText(300),
});
export const updateCompanySchema = createCompanySchema.partial().refine(hasChanges, "Send at least one field.");
export const companyListSchema = z.object(listQuery);

export type CreateCompanyInput = z.output<typeof createCompanySchema>;
export type UpdateCompanyInput = z.output<typeof updateCompanySchema>;
export type CompanyFilters = z.output<typeof companyListSchema>;
