# Nexus CRM

A CRM for small sales teams: one shared place for customers, deals and follow-ups. Each business gets its own private workspace.

**[Open the live demo →](https://nexus-crm-gaurab19.netlify.app)**  Create an account and a workspace, then choose **Add sample records**. Please don't enter real customer
data. The demo can't send email yet, so invitations and password resets are off. The first page can take a few seconds.

Built with Next.js, TypeScript and PostgreSQL, one working slice at a time, to learn backend engineering.

![The dashboard: open pipeline, deals won this month, next tasks and new contacts](docs/images/dashboard.png)

## Quick start

**1. Install these two first**

- [Node.js 24 or newer](https://nodejs.org)
- [Docker Desktop](https://www.docker.com/products/docker-desktop). Open it and leave it running.

**2. Get the code**

```bash
git clone https://github.com/Gaurab19/nexus-crm.git
cd nexus-crm
```

**3. Set it up**

| macOS and Linux | Windows |
| --- | --- |
| `./setup.sh` | `setup.cmd` (in PowerShell: `.\setup.cmd`) |

This installs the packages, creates your settings, starts the database and prepares it. Running it again is safe: it keeps your settings and
your data.

**4. Start it**

```bash
npm run dev
```

Open http://localhost:3000, create an account and a workspace, then choose **Add sample records** to have something to look at.
Emails never leave your computer. Read them at http://localhost:8025.

## Every day after that

| To | Run |
| --- | --- |
| Start | Open Docker Desktop, then `npm run db:up` and `npm run dev` |
| Stop | Press `Ctrl+C`, then `npm run db:down`. Your data is kept |
| Update after `git pull` | Run the setup again |

## What it does

- **Contacts and companies** with tags, search, filters, notes, and a log of calls, meetings and emails
- **Deals** on a drag-and-drop board, with stages you can edit and a reason for every lost deal
- **Tasks** with due dates, priorities and people
- **Reports:** value won per month, win rate, lost reasons and results per person
- **CSV import** for contacts, and **export** for contacts, companies and deals
- **Teams:** invitations, and owner, admin and member roles
- **Accounts** with email confirmation and password reset
- **Made for Nepal first:** +977 phone numbers and NPR by default, with other countries and currencies available

| | |
| --- | --- |
| ![Deals board](docs/images/deals.png) | ![Reports](docs/images/reports.png) |

**Not built yet:** task reminders, and email on the live demo. See the [milestones](docs/06-milestones.md).
The [guide](docs/07-guide.md) explains how to try every part.

## If something goes wrong

| You see | Do this |
| --- | --- |
| "Docker isn't running" | Open Docker Desktop, wait until it has started, run the setup again |
| "port is already allocated" | Another program uses port 5433, 1025 or 8025. Close it, run the setup again |
| "Port 3000 is in use" | Close the other app. Sign-in expects this address |
| "Invalid environment variables" | Run `npm run setup:env`. If you already have a `.env`, compare it with [Settings](#settings) |
| "permission denied: ./setup.sh" | Run `sh setup.sh` |

To start over with an empty database, run `docker compose down --volumes` and then the setup. **This permanently deletes your local CRM data.**

## Settings

The setup writes these to `.env`, which Git ignores.

| Name | Meaning |
| --- | --- |
| `DATABASE_URL` | Where PostgreSQL is |
| `BETTER_AUTH_URL` | The address people open the app at |
| `BETTER_AUTH_SECRET` | Protects sign-in sessions. Random, at least 32 characters, never shared |
| `SMTP_URL` | Optional. A real email service. Without it, development uses the local inbox |
| `MAIL_FROM` | Optional. The sender's name and address |
| `CLIENT_IP_HEADER` | Optional. The header in which your host puts the visitor's address, used to limit sign-in attempts |

## Put it online

The demo runs on [Netlify](https://www.netlify.com), with a Netlify Database. To run your own on its free plan:

```bash
npx netlify-cli login
npx netlify-cli sites:create --name your-name
npx netlify-cli env:set BETTER_AUTH_URL https://your-name.netlify.app
npx netlify-cli env:set CLIENT_IP_HEADER x-nf-client-connection-ip
npx netlify-cli env:set BETTER_AUTH_SECRET "$(openssl rand -base64 48)" --secret --context production
npx netlify-cli deploy --remote --prod
```

The first deploy creates the database, and every deploy updates it. Run the last command again to publish new changes: pushing to GitHub
doesn't. For email, set `SMTP_URL` and `MAIL_FROM` the same way and deploy again.

## For developers

The project uses [pnpm](https://pnpm.io), at the version named in `package.json`. Add packages with pnpm, not npm. Scripts run with either.

```bash
npm run lint
npm run typecheck
npm test              # unit and integration
npm run test:e2e      # builds for production and drives a real browser
```

The tests need the database running, and use their own: `nexus_test` and `nexus_e2e`, never your data in `nexus_dev`.
The first browser run also needs `npx playwright install chromium`.

**Changing the database:** edit `src/db/schema`, run `npm run db:generate -- --name what_changed`, **read the generated SQL**, then
`npm run db:migrate`.

| Part | Choice |
| --- | --- |
| Web and API | Next.js, React, TypeScript, Tailwind CSS |
| Data | PostgreSQL 18, Drizzle ORM |
| Sign-in | Better Auth |
| Tests | Vitest, Playwright |

## Documentation

1. [Product requirements](docs/01-product-requirements.md)
2. [User journeys](docs/02-user-journeys.md)
3. [Architecture and decisions](docs/03-architecture.md)
4. [Data model](docs/04-data-model.md)
5. [API](docs/05-api.md)
6. [Milestones](docs/06-milestones.md)
7. [Guide and manual tests](docs/07-guide.md)
