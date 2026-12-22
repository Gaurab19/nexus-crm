// Prepares everything needed to run the app. Safe to run again: it keeps your .env and your data.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

process.chdir(path.resolve(import.meta.dirname, ".."));

function stop(message) {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

// Every command below is fixed text, so running it through a shell is safe. Windows needs one to find npx.
const succeeds = (command) => spawnSync(command, { shell: true, stdio: "ignore" }).status === 0;
function step(title, command, help) {
  console.log(`\n→ ${title}`);
  if (spawnSync(command, { shell: true, stdio: "inherit" }).status !== 0) stop(help);
}

if (!succeeds("docker --version")) stop("Docker isn't installed. Get Docker Desktop from https://www.docker.com/products/docker-desktop, open it, then run this again.");
if (!succeeds("docker info")) stop("Docker isn't running. Open Docker Desktop, wait until it says it is running, then run this again.");

// npx fetches the exact pnpm this project was built with, so nobody has to install it first.
const pnpm = `npx --yes ${JSON.parse(readFileSync("package.json", "utf8")).packageManager}`;

step("Installing packages", `${pnpm} install --frozen-lockfile`, "Packages couldn't be installed. Check your internet connection, then run this again.");
step("Creating settings", "node scripts/setup-env.mjs", "The .env file couldn't be written. Check that you can write to this folder.");
step("Starting the database and the local inbox", "docker compose up -d --wait", "Docker couldn't start them. If the message above says a port is already in use, close the program using 5433, 1025 or 8025.");
step("Preparing the database", `${pnpm} db:migrate`, "The database couldn't be prepared. Read the message above, then run this again.");

console.log(`
✓ Ready. Start the app with:

    npm run dev

  App    http://localhost:3000
  Inbox  http://localhost:8025  (every email the app sends lands here)
`);
