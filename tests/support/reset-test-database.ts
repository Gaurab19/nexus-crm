import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

/** Rebuilds the test database from the committed migrations, so the tests also prove that those work. */
export default async function resetTestDatabase(project: TestProject) {
  const url = project.getProvidedContext().databaseUrl;
  // This drops everything. Never let a wrong variable point it at real data.
  if (!new URL(url).pathname.endsWith("_test")) {
    throw new Error("Refusing to reset a database whose name doesn't end in _test.");
  }
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("drop schema if exists drizzle cascade; drop schema public cascade; create schema public;");
    await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  } finally {
    await client.end();
  }
}
