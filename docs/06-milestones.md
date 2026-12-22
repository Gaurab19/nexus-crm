# Milestones

Each milestone is a working slice: schema, service, API, interface and tests.

| # | Slice | Done when | You will practise |
| --- | --- | --- | --- |
| **M1 ✅** | Sign-up → workspace → membership → protected dashboard | Isolation and role tests pass against PostgreSQL | Sessions, transactions, tenancy |
| **M2 ✅** | Email verification, password reset, invitations, member management | An invitation works once, expires, and can't be used by another email; the last owner can't leave | Token hashing, concurrency, email |
| **M3 ✅** | Contacts and notes and tags (the RLS decision remains) | Search and filters are scoped and paginated | Indexes, cursors, RLS |
| **M4 ✅** | Companies | Deleting a company keeps its contacts | Joins, composite foreign keys |
| **M5 ✅** | Deals on a default pipeline, editable stages | Invalid moves rejected; two people moving one deal at once is safe | State machines, locking, idempotency |
| M6 | Tasks and activity timeline ✅, reminders ⬜ | Reminders are sent once | Background jobs, time zones |
| M7 | Global search ✅, measured on large data ⬜ | Query plans reviewed on a large seeded dataset | Full-text and trigram search, `EXPLAIN` |
| **M9 ✅** | Phone rule, call log, lost reasons, CSV import and export, reports | A repeated import adds nothing; exports hold one workspace only | Parsing untrusted files, aggregate queries |
| M8 | Deployment ✅, backups, logs and alerts ⬜ | Reproducible deploy with backups, logs and alerts | Docker, CI/CD, monitoring |

## Required scenarios

| Scenario | Status |
| --- | --- |
| A user can't read another organization's data | ✅ every record type |
| A salesperson can't perform administrator actions | ✅ |
| Unauthenticated users can't reach protected routes | ✅ |
| Repeated requests don't create duplicates | ✅ |
| Deleting a company doesn't destroy unrelated data | ✅ |
| Invalid deal transitions are rejected | ✅ |
| An invitation works once, only for its address | ✅ |
| A workspace always keeps an owner | ✅ |
