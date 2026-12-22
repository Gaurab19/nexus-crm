# Guide and manual tests

## What Nexus CRM is

A CRM (customer relationship management app) is a shared memory for people who sell. Without one, customer details live in
inboxes, spreadsheets and heads. Nexus CRM keeps them in one place that the whole team can see.

| Word | Meaning | Example |
| --- | --- | --- |
| Workspace | One business's private area | Northwind Traders |
| Company | A business you sell to | Harbour Logistics |
| Contact | A person, usually at a company | Maya Okafor, Operations Director |
| Deal | Something you hope to sell, with a value | Fleet tracking rollout, NPR 48,000 |
| Stage | How far along a deal is | Qualified → Meeting → Proposal → Negotiation → Won or Lost |
| Task | Something you promised to do | Send the revised quote by Friday |

A normal day: open the dashboard, see what is overdue, call Maya, log the call, move the deal to Negotiation and set a task for Friday.

## Try everything

Follow [Quick start](../README.md#quick-start), then open http://localhost:3000. **All email arrives at http://localhost:8025**, never in a real inbox.

### 1. First look

1. Sign in. On an empty workspace, choose **Add sample records**. Expect 4 contacts, 3 companies and 5 deals, one of them won.
2. Open the menu with your name and switch to **Dark mode**. Reload. It should stay dark. Switch back the same way: the app starts light.
3. Press ⌘K (Ctrl+K on Windows) and type `har`. Expect Harbour Logistics and two people.

### 2. Sell something

1. Add a company, a contact at that company with the tags `vip, partner`, and a deal worth 1200.50.
2. In **Deals**, drag it to Proposal. Open it: the history shows the move.
3. Choose **Mark as won**. The dashboard's "Won this month" goes up. **Reopen** brings the deal back.
4. In **Contacts**, choose the `vip` tag. Only that contact is listed.
5. Mark another deal as lost. It asks why. **Reports** then shows the reason, your win rate and the value won per month.

### Phone numbers and calls

1. Add a contact with the phone `98123`. Expect "Enter 10 digits. This has 5."
2. Paste `+91 98765 43210`. The country changes to India by itself.
3. Save, then use **Call** or **WhatsApp**. Both really contact that number, so use your own.
4. Under **Notes and calls**, choose **Call** and write what was said. The history shows a logged call.

### Import and export

1. In **Contacts → Import**, download the template, add a few people and give one of them a 5-digit phone.
2. Choose the file. It reports the bad row and saves nothing until you press **Import**.
3. Import the same file again. Contacts with an email are skipped as already saved. Contacts without one are added again, because nothing
   identifies them.
4. **Export** contacts and open the file in a spreadsheet.
5. In **Settings**, change the currency. New deals use it, and existing deals keep theirs.

### 3. Tasks

1. On the deal, add a task due yesterday. It appears in red on the dashboard.
2. Tick it. It moves to **Completed**, and the deal's history mentions it.

### 4. Your team

You need a second person, so use a private browser window.

1. In **Team**, invite `sam@example.com` as a member. Find the email at http://localhost:8025.
2. Open its link in the private window, create an account with **that same address** and join.
3. As Sam, look for Archive on a contact, Export in Contacts and for the forms in Settings. None of them is there.
4. As yourself, make Sam an admin. Sam reloads and now has them all.
5. Remove Sam. When Sam reloads, the workspace is a 404.

### 5. Try to break it

| Try | Expected |
| --- | --- |
| Open an invitation link while signed in as someone else | It names the right address and offers no Join button |
| Open an invitation link a second time | "This invitation doesn't work" |
| Leave a workspace as its only owner | Refused: a workspace needs an owner |
| In Settings, remove a stage that holds deals | Refused, and nothing changes |
| Sign in as someone outside and open your workspace's URL | 404, as if it didn't exist |
| Open one deal in two tabs, move it in both | The second move is refused as out of date |
| Enter a wrong password four times quickly | "Too many attempts" |

### 6. Forgotten password

Sign out, choose **Forgot your password?**, open the link from the inbox and set a new password. The old password and the used link should
both stop working.

## Known limits

- No reminders are sent for tasks that are due.
- Phone numbers must have 10 digits, so Nepalese landlines can't be saved.
- Calls, meetings and emails are logged by hand. The app doesn't listen to calls or read mail.
- Reports cover one currency at a time and don't convert. Their months follow UTC.
- "Overdue" uses the date in UTC, so around midnight it can differ from your calendar.
- Email goes only to the local inbox until an SMTP service is set. The live demo sends none.
