import "server-only";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { inBackground } from "@/lib/background";
import { env } from "@/lib/env";
import { trySendEmail } from "@/lib/email/send";
import { resetPasswordEmail, verifyEmail } from "@/lib/email/templates";

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
    usePlural: true,
    // Off by default. Sign-up writes a user and an account, and must not leave one without the other.
    transaction: true,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    // If someone else knew the old password, a reset should lock them out.
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      // Not awaited: a slower answer for known addresses would reveal who has an account.
      inBackground(() => trySendEmail(resetPasswordEmail(user.email, url)));
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) => {
      inBackground(() => trySendEmail(verifyEmail(user.email, url)));
    },
  },
  rateLimit: {
    enabled: env.NODE_ENV === "production" && env.AUTH_RATE_LIMIT === "on",
    // The default store is process memory, which resets on deploy and isn't shared between instances.
    storage: "database",
  },
  advanced: {
    database: { generateId: "uuid" },
    ipAddress: { ipAddressHeaders: [env.CLIENT_IP_HEADER] },
  },
  telemetry: { enabled: false },
});
