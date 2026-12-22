# Architecture

## Overview

One Next.js process and one PostgreSQL database: a modular monolith. Modules are separated by folders and
import rules, not by a network.

```mermaid
flowchart TB
  Browser
  subgraph Next[Next.js process]
    Pages[Pages: server components]
    API[Route handlers: /api]
    Ctx[Workspace context: who are you, what is your role here?]
    Svc[Services: use cases and permission checks]
    Repo[Repositories: SQL only]
    BA[Better Auth: users and sessions]
  end
  PG[(PostgreSQL)]
  Browser -- navigation --> Pages
  Browser -- fetch --> API
  Pages --> Ctx
  API --> Ctx
  Pages --> BA
  API --> BA
  Ctx --> Svc --> Repo --> PG
  BA --> PG
```

Server components call services directly. Calling our own HTTP API from the server would add a network hop and
lose types. The REST API serves the browser and any future client, and both paths go through the same services,
so a permission check cannot exist in one and be missing from the other.

## Folders

```text
src/
  app/                    Routing only: pages and route handlers, kept thin
  modules/
    auth/                 Better Auth config, session helpers, forms
    organizations/
      permissions.ts      Domain: pure role rules, no I/O
      schemas.ts          Zod input schemas, shared by browser and server
      repository.ts       Database access, no permission logic
      service.ts          Use cases: check permission, then act
      context.ts          Resolves user + slug to a role, or 404
      components/
  db/                     Connection and Drizzle schema
  lib/                    Env, errors, HTTP helpers with no business meaning
```

Rules: `app` → `modules` → `db`/`lib`, never backwards. A module uses another module's service or context, not its
repository. Client components import only `schemas.ts`, `permissions.ts` and types.
Two exceptions use repositories of other modules: history is written inside the transaction of the change it describes, and `transfer`
imports a whole file in one transaction.

## Request lifecycle for `PATCH /api/organizations/acme`

1. Reject anything that isn't JSON (`415`).
2. Load the session from the cookie (`401`).
3. Find the membership for this user and slug **in a single query** (`404` if there is none).
4. Parse the body with Zod (`422`).
5. The service checks the role (`403`), then updates the row.

## Decisions

### ADR-1. Better Auth for identity, our own tables for tenancy

**Better Auth handles** users, password hashing, sessions, cookies and rate limiting. Mistakes there are easy to
make and expensive.

**We do not use its organization plugin**, although it covers members, roles and invitations.

- Tenancy is the centre of this domain. Creating a workspace will also create its default pipeline in the same
  transaction, and later tables need foreign keys to memberships.
- The plugin keeps an *active organization* in the session. Two tabs on two workspaces then share one mutable
  value, and a write can land in the wrong tenant. We put the workspace in the URL instead.
- Modelling tenancy is something this project exists to teach.

**Cost:** we had to build and secure invitations ourselves (ADR-9). If speed mattered more than learning, the plugin would
have been the better choice. Switching now means migrating members and invitations.

### ADR-2. Shared tables with `organization_id`

| Option | Isolation | Operational cost |
| --- | --- | --- |
| Database per tenant | Strongest | Migrations and connections multiplied by tenant count |
| Schema per tenant | Strong | Same migration problem, slightly cheaper |
| **Shared tables** | Depends on every query | One migration, one pool |

Shared tables fit many small tenants. The weakness is that one forgotten `WHERE` leaks data, so there are layers:
a context that can only be obtained through a membership check, composite foreign keys
([04-data-model.md](04-data-model.md)), and isolation tests.

PostgreSQL row-level security would be another layer. It is **not** in place. It needs a separate non-owner database
role and a per-transaction setting. It was left out when contacts, companies and deals arrived: the composite keys and the
isolation tests cover today's code. **This is still open**, and should be settled before anyone else's data is stored here.

### ADR-3. Authorization happens next to the data

There is no `proxy.ts`. Next.js documents it as suitable only for optimistic checks, and layouts do not re-render on
every navigation, so neither can be the real guard. Each page and each route handler resolves its own context.

### ADR-4. Non-members get 404, under-privileged members get 403

A 403 would confirm that a competitor's workspace exists. A member already knows it does, so there a 403 is clearer.

### ADR-5. UUIDv7 primary keys

Sequential integers reveal volume and invite guessing. Random UUIDv4 values scatter inserts across the B-tree index.
UUIDv7 starts with a timestamp, so new rows land together. PostgreSQL 18 generates it natively. The trade-off is that
an ID reveals its creation time. An ID is never treated as a secret or as permission.

### ADR-6. `cacheComponents` is off

The scaffold enables it. Every page here is private and per user, so a static shell gains little, while streaming
it first means redirects and 404s are sent with status 200. Worth revisiting for public pages.

### ADR-7. Moving a deal locks it first

`moveDeal` runs `SELECT ... FOR UPDATE` on the deal, then checks the rules, then writes. Without the lock, two people could both
read "Proposal", both pass the checks and both write. The client also sends the stage it believes the deal is in, so a move
made from an outdated board gets `409` instead of overwriting a colleague's change.

### ADR-8. Archive instead of delete

There is no delete endpoint for contacts, companies or deals. Archiving is reversible and keeps history. The cost is that
every list must filter on `archived_at`, and that a real "erase this person" request needs its own process later.

### ADR-9. Invitation links are secrets, stored as hashes

The link holds 32 random bytes and the database keeps only their SHA-256 hash, so a leaked backup contains no usable links. A slow
password hash isn't needed, because nobody can guess 256 random bits. Accepting is one `UPDATE … WHERE unused AND unexpired AND email
matches`, so two clicks at once can't both succeed. Receiving the link proves the address, so accepting also confirms the email.

### ADR-10. Team changes take turns

Two owners who remove each other at the same moment would each see "there is another owner" and both succeed, leaving none. Changes to a
team lock its organization row first, then read the roles again.

### ADR-11. Email is sent during the request

There is no queue. A slow mail server makes "Send invitation" slow, and a failed one is reported so the person can retry. Reminders will
need a background job, and that is the time to move email there too.

### ADR-12. One stored form for phone numbers

"981-234 5678" and "+977 9812345678" are the same number, so both are stored as `+9779812345678`. Search, `tel:` links and WhatsApp then work
without guessing. The rule is ten digits after the code, which fits mobile numbers in Nepal, India, the US, Canada and the UK. It refuses
Nepalese landlines, which are shorter. Each country offered must have its rule in `src/lib/phone.ts`. Numbers saved before the rule are kept
until someone changes them, and there is deliberately no database constraint, because it would reject those rows.

### ADR-13. CSV files are untrusted in both directions

A cell that starts with `=`, `+`, `-` or `@` runs as a formula when a spreadsheet opens it, and anyone who can add a contact chooses its name. Export puts an
apostrophe before such cells, and import removes it. Import first runs without saving, then again to save, in one transaction. Each row's
idempotency key comes from the import's ID and the row number, so sending the same import twice adds nothing.
Export is limited to owners and admins, because it takes the whole customer list out at once. That slows down a careless or departing member. It
doesn't stop someone from copying what they can read.

### ADR-14. Netlify for the demo

The app needs a server and PostgreSQL 18, because its IDs come from `uuidv7()`. Netlify offers both in one free account. Migrations run before the build,
so a failed one stops the deploy and the old version stays online. The old version also keeps running for a moment against the new tables, so a migration
must not remove anything the old version still uses. Emails sent after the response go through Next.js `after`, because a serverless host may
stop once it has answered. On the free plan the server is in Ohio, which adds delay for visitors in Nepal. Only `netlify.toml` and one header setting
are specific to Netlify, so moving elsewhere stays easy.

## Known security gaps

| Gap | Consequence | Planned |
| --- | --- | --- |
| Email confirmation is optional | An unconfirmed account can be used. It can't gain access to a workspace, because joining needs the emailed link | Decide before launch |
| Sign-up reveals registered emails | Account enumeration | Decide with the row above |
| Email needs an SMTP service | Without `SMTP_URL`, production can't send invitations or resets | M8 |
| Rate limiting trusts the header named in `CLIENT_IP_HEADER` | A client can evade it on a host that doesn't set that header itself. Checked on Netlify: a faked address is ignored | Check again on any new host |
| No row-level security | See ADR-2 | Decide before real customer data |
