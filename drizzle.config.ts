import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// Variables that are already set win over .env, so CI and tests can override them.
if (existsSync(".env")) process.loadEnvFile(".env");

// Hosts such as Neon put a connection pooler in front of DATABASE_URL. Migrations need the direct address.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? process.env.NETLIFY_DB_URL;
if (!url) throw new Error("DATABASE_URL is not set. Run `pnpm setup:env`.");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  casing: "snake_case",
  dbCredentials: { url },
});
