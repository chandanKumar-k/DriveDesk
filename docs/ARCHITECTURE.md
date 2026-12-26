# How DriveDesk works

[Project home](../README.md) · [HTTP reference](API.md) · [Database diagram](schema.svg)

![Browser, API, local bootstrap and database](architecture.svg)

## Request path

The compiled React app and FastAPI share an origin. The browser uses the URL fragment for pages such as `/#/drives`. Vite proxies `/api` during development. React Router hides routes for the wrong role. FastAPI independently loads the current account on every protected request. A student cannot grant permission by changing a React state variable.

The landing page loads `/api/config`. The authenticated workspace loads `/api/desk`, a collection of related records scoped to the signed-in role. Following a successful write, the app fetches a fresh workspace. Use the circular arrow in the workspace for changes made in another session. There is no background polling. In the separate offline preview, **reloading the browser tab** resets the sample database in memory.

## Why a CGPA edit can show zero eligible drives

A student controls their profile. An officer controls the verified flag. Saving changed academic details clears the flag. A student can still see existing applications and outcomes. Each new application needs verified academic details, even if the CGPA clears the threshold.

To reproduce with fresh sample records, use **Student demo → My profile**, change Aarav's CGPA from 8.62 to 9.50 and save. The count moves from 9 to 0 while verification is pending. Sign out and choose **Officer demo → Students → Aarav Rao → Verify profile** after checking the changed CGPA. Sign back in as the student. The new count is 10 when all the original deadlines are still open. The dashboard counts open, eligible drives that the student has not already applied to. The sample counts can change as deadlines pass.

Verification is a human approval step. There is no integration with a university transcript system. An officer should review fresh data against official records. A future revision could submit the record version seen by the officer and reject a verification if another edit occurred since opening the dialog.

## Pia and the officer profile

For each placement message React requests a fresh officer workspace. A small nearest-neighbour classifier compares weighted words and three-character sequences to labelled examples. Rules resolve named people, branches, drives, application numbers, stages and times. Results and counts come from authorized records. A reference such as “her applications” can reuse the last identified student. Ambiguous matches need clarification. Keep queries to one task at a time.

A proposed action holds a typed description, target and payload. Clicking the confirmation button dispatches one of a fixed set of requests through the existing API client. Server-side role checks, row locks, stage rules, audit records and notifications still apply. Verification and scheduling also compare the reviewed values against the locked row. A successful action refreshes the dashboard. The profile reads the current officer's identity and filters the recent audit window by officer ID.

The optional drafting path sends just the current message and a writing instruction to a loopback Ollama service. It has no database tools. Generated text is rendered as plain text and is never parsed as a task. The 20 most recent turns are held in component state. Signing out or refreshing clears that state. The separate HTML preview has in-memory fictional data and no model service.

## Database relationships

![DriveDesk tables with directed foreign-key relationships](schema.svg)

A line starts at a parent record and points to its dependent rows. A fork means many rows are possible, a bar means at most one. PK marks a primary key, FK a foreign key and UK a unique key. The login failure table stands alone because attempts can target an address with no account.

- **Identity** — users hold authentication and role information. Students extend the same numeric key with academic data. Officers have no student row. Each account can have multiple login sessions and notifications.
- **Records** — skills use a composite key. The résumé table uses student ID as its primary key. A new upload replaces the previous binary. Dashboard queries fetch timestamps only.
- **Recruiting** — companies have multiple drives. A drive represents one opening, one numeric rule set and a set of eligible branches. Saved drives form a many-to-many relationship between students and openings.
- **Pipeline** — applications connect a student and drive. Their current status supports filtering. The chronological history preserves stage changes. An interview is unique per application and round. Rescheduling updates that slot. Audit records include the officer, action and timestamp.

These tables separate reusable employer data, profile attributes, files, stage transitions and repeating lists. The current application status intentionally duplicates the last history entry. Both are changed in the same transaction. A student's final stage is hidden from the response and the history until published. Skills and allowed branches have individual rows, so no query needs to split a comma-delimited database field.

To edit the diagram, change [schema.dot](schema.dot) and run `dot -Tsvg docs/schema.dot -o docs/schema.svg` from the project root with Graphviz installed. The actual table definitions are in [models.py](../backend/app/models.py) and the [initial migration](../backend/migrations/versions/0001_initial.py).

## Transaction boundaries

1. **Apply** loads the current student's profile and drive with shared PostgreSQL row locks. Drive edits use a conflicting lock and update criteria in the same transaction. The server checks the time after acquiring locks. It collects every failed condition with the same rules used by the dashboard.
2. If eligible, insert the application and flush. PostgreSQL enforces the unique pair of student and drive. Two concurrent valid submissions yield one creation and one conflict. The winner saves an Applied history entry and a notification before committing.
3. **Advance** obtains a row lock and checks the requested next stage against the current status. The allowed positive path is Applied → Under review → Shortlisted → Online assessment → Technical interview → HR interview → Selected. Rejected can follow any nonterminal stage. Final stages cannot be changed through the API.
4. **Publish** checks for an unpublished terminal decision, timestamps it, notifies the student and records an officer audit action. The change and its audit event commit together.

Indexes cover unique email, sessions, throttle buckets, drive deadlines, application dates, applications by drive, history by application, interview times and notifications by user. The composite application key also supports lookups starting with the student ID. The two-column unique constraint serializes conflicting inserts at the database level.

## Analytics definitions

The dashboard computes its figures in the browser using the officer's authorized database response. A branch filter selects the students before aggregating their applications.

| Measure | Calculation |
| --- | --- |
| Applications | Number of application rows |
| Published offers | Selected applications with a publication timestamp |
| Selection rate | Published offers divided by all applications |
| Interview conversion | Published offers divided by applications that reached Technical interview |
| Students placed | Distinct students with at least one published offer, grouped by current branch |
| Monthly trend | Application timestamps grouped by UTC month |
| Salary distribution | Published offers grouped by current drive package in lakhs of rupees per year |

A zero denominator displays a dash. Two offers to one student count twice as offers and once as a placed student. Records reflect current profile and job details. Historical reporting would require snapshots of the branch and package at decision time.

## Boundaries for further engineering

This local build reads a campus-sized dataset into the officer workspace. Paginated, permission-scoped queries and server-side reporting would reduce data transfer for a larger campus. A read uses multiple queries and may need a refresh after concurrent edits. Audit logs are append-only through the UI, but a database administrator can change them. PDF checks validate structure, size and common active-content markers. They do not provide malware scanning.

Keep the demo on loopback and use synthetic data. Before real use, separate all demo accounts from live data, require HTTPS and secure cookies, integrate campus identity and enrollment records, define retention and access policies, isolate and scan uploads, and add backups and monitoring.
