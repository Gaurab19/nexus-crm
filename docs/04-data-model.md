# Data model

## Built now

```mermaid
erDiagram
  users ||--o{ sessions : has
  users ||--o{ accounts : "signs in with"
  users ||--o{ organization_members : "belongs through"
  organizations ||--o{ organization_members : has
  organizations {
    uuid id PK
    text name
    text slug UK
    timestamptz created_at
    timestamptz updated_at
  }
  organization_members {
    uuid organization_id PK,FK
    uuid user_id PK,FK
    enum role
    timestamptz created_at
    timestamptz updated_at
  }
  users {
    uuid id PK
    text name
    text email UK
    boolean email_verified
  }
```

`verifications` and `rate_limits` also exist. They belong to Better Auth. Password hashes are in `accounts`, never in
`users`.

| Choice | Reason |
| --- | --- |
| Members keyed by `(organization_id, user_id)` | Duplicate membership is impossible, and other tables can reference the pair |
| Extra index on `user_id` | The primary key starts with `organization_id`, so it cannot serve "which workspaces am I in?" |
| `organization_id` → cascade | A membership means nothing without its organization |
| `user_id` → **restrict** | Deleting a user must not silently leave a workspace with no owner |
| Slug format is a `CHECK` | The slug is part of a URL, so the rule holds even for a manual `INSERT` |
| `timestamptz` everywhere | Plain `timestamp` drops the time zone |

### CRM records

```mermaid
erDiagram
  organizations ||--o{ companies : owns
  organizations ||--o{ contacts : owns
  organizations ||--o{ pipelines : owns
  companies |o--o{ contacts : employs
  companies |o--o{ deals : "is buyer in"
  contacts |o--o{ deals : "is lead for"
  contacts ||--o{ notes : has
  pipelines ||--|{ pipeline_stages : "is made of"
  pipeline_stages ||--o{ deals : holds
  organization_members |o--o{ deals : owns
  organizations ||--o{ activities : logs
```

| Table | Worth knowing | When something it points to is deleted |
| --- | --- | --- |
| companies | `website` accepts only http and https | |
| contacts | email unique per workspace, ignoring case, among contacts that aren't archived. `phone` is stored as `+9779812345678` | company → `company_id` becomes null |
| organizations | `currency` is suggested for new deals and never converts existing ones | |
| pipelines, pipeline_stages | each workspace gets one pipeline with six stages when it is created | a stage that holds deals can't be deleted |
| deals | `value_minor` is a `bigint` of cents, plus a currency code. `lost_reason` is cleared when a deal is reopened | company, contact or owner → that column becomes null |
| notes | belong to a contact. `kind` is note, call, meeting or email | deleted with the contact |
| activities | append-only, about exactly one record (a `CHECK` ensures it) | deleted with the record |

| invitations | only a hash of the link's secret is stored; one open invitation per address and workspace | deleted with the workspace |
| tasks | may link to a contact and a deal | contact, deal or assignee → that column becomes null |
| tags, contact_tags | names are unique per workspace, ignoring case | deleted with the tag or contact |

Money is an integer because floating point can't represent `0.10` exactly. Totals are kept per currency and never added
together.

`idempotency_key` is unique per workspace. The browser makes one key per open form, so a repeated request finds the first
record instead of creating a second.

### Composite foreign keys

Every table that others refer to has `UNIQUE (organization_id, id)`, and references include the tenant:

```sql
FOREIGN KEY (organization_id, company_id)
  REFERENCES companies (organization_id, id)
  ON DELETE SET NULL (company_id)
```

A plain `FOREIGN KEY (company_id)` would accept a contact in Acme that points to a company in Globex, because that company
does exist. The composite key makes PostgreSQL reject it. `SET NULL (company_id)` names the column so that
`organization_id` is not cleared as well. Drizzle can't generate that column list, so it was added to the migration by hand.

A deal's owner references `organization_members (organization_id, user_id)`. That makes "the owner must belong to this
workspace" a database fact.

## Planned

A record of sent reminders, so that each is sent once.

## Migrations

`src/db/schema` is the source. `pnpm db:generate` writes SQL into `drizzle/`, which is reviewed and committed, and
`pnpm db:migrate` applies it. `drizzle-kit push` is not used because it leaves no history to review or replay.
