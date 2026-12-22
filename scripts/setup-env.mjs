import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

// The database password isn't a secret: compose.yaml opens that port to this computer only.
const contents = `# Settings for this computer only. Never commit this file. README.md explains each one.
DATABASE_URL=postgres://nexus:nexus@localhost:5433/nexus_dev
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=${randomBytes(32).toString("base64url")}
`;

if (existsSync(".env")) {
  console.log(".env already exists, leaving it unchanged.");
} else {
  writeFileSync(".env", contents, { mode: 0o600 });
  console.log("Created .env with a new random secret.");
}
