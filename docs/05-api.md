# API

JSON over HTTPS, authenticated by the session cookie. Better Auth owns `/api/auth/*`; everything else follows
this document.

## Conventions

- Success: `{ "data": ... }`
- Failure: `{ "error": { "code", "message", "fieldErrors"? } }`

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | `bad_request` | Body is not valid JSON |
| 401 | `unauthenticated` | No valid session |
| 403 | `forbidden` | You are a member, but your role doesn't allow this |
| 404 | `not_found` | Doesn't exist, **or** you aren't a member |
| 409 | `conflict` | Unique value already taken |
| 415 | `unsupported_media_type` | Body isn't `application/json` |
| 422 | `validation_failed` | See `fieldErrors` |
| 502 | `email_failed` | Saved, but the email couldn't be sent |
| 500 | `internal_error` | Logged on the server, no details sent |

**CSRF.** The session cookie is `SameSite=Lax`, so other sites can't send it with a POST or PATCH. Requiring
`application/json` is a second barrier, because an HTML form cannot send that type and a cross-origin `fetch` would need a
CORS preflight that we never approve.

## Built

| Method and path | Who | Request | Success |
| --- | --- | --- | --- |
| `GET /api/organizations` | Signed in | none | `200` your workspaces, with your role in each |
| `POST /api/organizations` | Signed in | `{ name, slug }` | `201` workspace; you become owner |
| `GET /api/organizations/:slug` | Member | none | `200` workspace |
| `PATCH /api/organizations/:slug` | Admin, owner | `{ name?, currency? }` | `200` workspace |
| `GET /api/organizations/:slug/members` | Member | none | `200` members |

- `name`: 1–80 characters after trimming.
- `slug`: 3–48 characters; lowercase letters, digits and single hyphens inside. Fixed after creation, since it is the URL.

### Contacts, companies and deals

All paths start with `/api/organizations/:slug`. Records in another workspace answer `404`.

| Method and path | Who | Notes |
| --- | --- | --- |
| `GET /contacts` | Member | `?q=&source=&companyId=&archived=1&cursor=` |
| `GET /companies` | Member | `?q=&archived=1&cursor=` |
| `GET /deals` | Member | The board: `{ stages, deals }`, with deals closed in the last 30 days |
| `POST /contacts`, `/companies`, `/deals` | Member | Accepts `Idempotency-Key` |
| `GET`, `PATCH /{contacts,companies,deals}/:id` | Member | `PATCH` changes only the fields sent; a blank string clears one |
| `PUT /{contacts,companies,deals}/:id/archived` | Admin, owner | `{ archived: true \| false }` |
| `POST /contacts/:id/notes` | Member | `{ body, kind? }`; `kind` is `note`, `call`, `meeting` or `email` |
| `POST /deals/:id/move` | Member | `{ fromStageId, toStageId, lostReason? }`; `409` if closed or moved by someone else |
| `POST /deals/:id/reopen` | Member | Returns a won or lost deal to the first stage |

### Team, tasks and the rest

| Method and path | Who | Notes |
| --- | --- | --- |
| `GET`, `POST /invitations` | Admin, owner | `{ email, role }`. Only owners invite admins. `502` if the email can't be sent |
| `DELETE /invitations/:id` | Admin, owner | Cancels it |
| `PATCH /members/:userId` | Owner | `{ role }`; `409` for the last owner |
| `DELETE /members/:userId` | Yourself, or admin, owner | Admins can remove only plain members; `409` for the last owner |
| `GET`, `POST /tasks` | Member | `POST` accepts `Idempotency-Key` |
| `PATCH`, `DELETE /tasks/:id` | Member | `{ completed: true }` finishes a task |
| `GET /search` | Member | `?q=`, at least 2 characters; up to 5 of each kind |
| `PUT /pipeline` | Admin, owner | `{ stages: [{ id?, name }] }` in order; returns the saved stages; `409` if a removed one holds deals |
| `POST /contacts/import` | Member | `{ csv, importId, dryRun }`, up to 1000 rows and 1 MB. Returns `{ added, duplicates, newCompanies, problems }` |
| `GET /export/{contacts,companies,deals}` | Admin, owner | A CSV file, up to 10,000 records, without archived ones |
| `POST /sample-data` | Admin, owner | Fills an empty workspace |

`POST /api/invitations/accept` takes `{ token }` and isn't tied to a workspace, because the caller isn't a member yet. Contacts also accept
`tags`, and `GET /contacts` accepts `?tag=`.

A contact's `phone` may contain spaces, dashes and brackets. Ten digits without a code are taken as +977. It is returned as
`+9779812345678`, and anything else gets `422`.

A deal's `value` is sent as a string such as `"1200.50"` and returned as `valueMinor`, a whole number of cents.

**Moving is not a `PATCH`**, because it has its own rules and history.

**Repeated requests.** Workspaces have a unique slug, so a repeat gets `409`. Other records have no natural unique value, so the
client sends an `Idempotency-Key` UUID and a repeat returns the record that was created the first time.

**Pagination.** Contacts and companies return `{ items, nextCursor }`, 25 at a time, newest first. Offset pagination reads and
discards every skipped row, and it repeats or skips items when rows are added between requests. A cursor does neither. The price
is having no "jump to page 7". The board stops at 500 deals and the member list has no limit yet.
