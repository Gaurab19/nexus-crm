import "server-only";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
  BETTER_AUTH_SECRET: z.string().min(32),
  /** Any SMTP service. Development falls back to the local Mailpit inbox. */
  SMTP_URL: z.url({ protocol: /^smtps?$/ }).optional(),
  MAIL_FROM: z.string().default("Nexus CRM <no-reply@nexus.localhost>"),
  /** The header in which a host reports the visitor's real address. Used to limit sign-in attempts. */
  CLIENT_IP_HEADER: z.string().default("x-forwarded-for"),
  /** Only for automated tests, which sign up many users from one address. */
  AUTH_RATE_LIMIT: z.enum(["on", "off"]).default("on"),
});

// Netlify sets NETLIFY_DB_URL for the database it creates.
const parsed = envSchema.safeParse({ ...process.env, DATABASE_URL: process.env.DATABASE_URL ?? process.env.NETLIFY_DB_URL });

if (!parsed.success) {
  // Report names and reasons only. Values may be secrets.
  const problems = parsed.error.issues
    .map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid environment variables:\n${problems}\nRun \`pnpm setup:env\`.`);
}

export const env = parsed.data;
