import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import * as schema from "./schema";

// Hot reload re-runs this module in development. Without a shared pool, every edit would leak connections.
const globalForDb = globalThis as unknown as { nexusPool?: Pool };

const pool = globalForDb.nexusPool ?? new Pool({ connectionString: env.DATABASE_URL, max: 10 });
if (env.NODE_ENV !== "production") globalForDb.nexusPool = pool;

export const db = drizzle(pool, { schema, casing: "snake_case" });

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
/** Lets a repository function run on its own or inside a caller's transaction. */
export type Executor = typeof db | Transaction;
