# Product requirements

## Problem and users

Small sales teams lose track of who they spoke to, what was promised and which deals are real.
Nexus CRM gives each business a private workspace that holds its customers, deals and follow-ups.

| Persona | Needs |
| --- | --- |
| Owner | Set up the workspace, control who has access, see pipeline value |
| Admin | Manage members, pipelines and shared settings |
| Member (salesperson) | Work contacts, deals and tasks quickly |

## Requirements

Status: ✅ built, ⬜ planned. Milestones are described in [06-milestones.md](06-milestones.md).

| # | Requirement | Status |
| --- | --- | --- |
| R1 | Register, sign in and sign out with email and password | ✅ |
| R2 | Create a workspace and become its owner | ✅ |
| R3 | Belong to several workspaces and switch between them | ✅ |
| R4 | A non-member can neither read a workspace nor learn that it exists | ✅ |
| R5 | Roles limit what a member can do, enforced on the server | ✅ |
| R6 | Invite people, change roles, remove members | ✅ |
| R7 | Contacts: create, edit, archive, notes, search, filter, paginate | ✅ with tags |
| R8 | Companies, linked to contacts and deals | ✅ |
| R9 | Deals on a pipeline, with stage history and won/lost outcomes | ✅ with editable stages |
| R10 | Tasks with assignee, due date and priority | ✅ (reminders ⬜ M6) |
| R11 | Dashboard metrics from real queries | ✅ |
| R12 | Global search | ✅ (not measured on large data ⬜ M7) |
| R13 | Confirm an email address and replace a forgotten password | ✅ |
| R14 | Phone numbers have a country code (+977 unless another is chosen) and exactly 10 digits | ✅ |
| R15 | Log calls, meetings and emails on a contact | ✅ by hand |
| R16 | Record why a deal was lost | ✅ optional |
| R17 | Import contacts from CSV; export contacts, companies and deals | ✅ |
| R18 | Reports: value won per month, win rate, lost reasons, results per person | ✅ one currency at a time |
| R19 | A default currency for each workspace | ✅ NPR at first |

## Quality requirements

- **Isolation:** every tenant-owned query is scoped by organization, and tests prove it.
- **Integrity:** rules that must always hold are database constraints, not only application checks.
- **Accessibility:** every form control is labelled, errors are announced, everything works by keyboard.
- **Honesty:** the interface never shows placeholder numbers or links to features that do not exist.

## Out of scope for now

Email sync, marketing automation, billing, custom fields, public API keys, mobile apps, AI features.
