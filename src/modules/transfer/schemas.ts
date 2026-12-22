import { z } from "zod";

export const EXPORTS = ["contacts", "companies", "deals"] as const;
export type ExportType = (typeof EXPORTS)[number];

export const MAX_ROWS = 1000;
export const importSchema = z.object({
  csv: z.string("Choose a file.").min(1, "This file is empty.").max(1_000_000, "Use a file smaller than 1 MB."),
  /** Made once per chosen file. Sending the same import again adds nothing. */
  importId: z.uuid(),
  /** Check the file and report what would happen, without saving. */
  dryRun: z.boolean(),
});
export type ImportInput = z.output<typeof importSchema>;
export type ImportResult = { added: number; duplicates: number; newCompanies: number; problems: { row: number; message: string }[] };
