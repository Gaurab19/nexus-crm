# User journeys

## J1. New owner (built)

```mermaid
flowchart LR
  A[Sign up] --> B{Any workspaces?}
  B -- no --> C[Create workspace]
  B -- yes --> D[Dashboard]
  C --> D
```

| Situation | Expected result |
| --- | --- |
| Email already registered | Error on the form, nothing created |
| Workspace URL already taken | Error on the URL field, nothing created |
| "Create" sent twice | One workspace. The second request gets `409` |

## J2. Returning member (built)

1. Opens `/w/acme` while signed out and is sent to `/sign-in?next=/w/acme`.
2. Signs in and lands on `/w/acme`. A `next` that points to another site is ignored.
3. Uses the switcher to move to another workspace.

## J3. Outsider (built)

A signed-in user opens the URL of a workspace they don't belong to. They get a 404, identical to the
one for a workspace that doesn't exist.

## J4. Inviting a colleague (built)

An owner or admin enters an email and role → a single-use link that lasts 7 days is sent → the recipient signs up or in with
that address → membership is created and the invitation consumed in one transaction.

| Situation | Expected result |
| --- | --- |
| Signed in with another address | Told which address it is for. Can't join |
| Link used, expired, cancelled or replaced by a newer one | "This invitation doesn't work" |
| Invited again before accepting | The new link works and the old one stops |

## J5. Working a deal (built)

Create company and contact → create deal → drag through stages → each move is recorded → mark won, or
lost with a reason. A closed deal must be reopened before it can move again.

## J6. Forgotten password (built)

"Forgot your password?" → enter email → the same answer whether or not the account exists → a one-hour, single-use link → new
password → signed out on every device.

## J7. Following up (built)

Add a task on a contact or deal, or on the Tasks page → it appears on the assignee's dashboard → tick it → the contact's or deal's
history records it.

## J8. Bringing a list (built)

Export a spreadsheet as CSV → **Contacts → Import** → choose the file → see how many contacts are ready, which rows have problems and which
are already saved → confirm. Nothing is saved before that.
