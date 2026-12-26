# DriveDesk interview guide

## One minute walkthrough

DriveDesk helps students find campus openings and lets a placement officer manage hiring rounds. The hardest part is deciding who can apply when the data is changing. The dashboard explains the rules, and the server checks them again when a student applies. PostgreSQL prevents a double submission. The officer can decide an outcome privately, then publish it to the student.

For a live demo, start with Orbitline. Show a matching drive and a failed criterion. Apply, switch to the officer, advance the application and show its history. Then change the student's CGPA, point out the temporary zero eligible count and verify the academic profile as an officer. Explain why the existing application stays intact.

Use the running project to practice. Present the seed numbers as fictional. Describe your own changes and testing accurately, including the help you used to build the project.

## Trace one click through the code

- In `frontend/src/drives.tsx`, a student confirms an application. The UI sends a POST through `model.ts`. The browser attaches the session cookie.
- `backend/app/main.py` checks write headers. The student dependency in `auth.py` validates the signed JWT, expiry, database session, user ID and role. The client supplies the drive ID. The server derives the student ID.
- `operations.py` loads the drive and academic record under shared row locks. `rules.py` compares the student's verified details against the current rules. CGPA can equal the minimum, backlogs can equal the maximum, the branch must be allowed, graduation year must match and the current time must be strictly before the deadline.
- On failure, the API returns an explanation and writes no application. On success, the server inserts the application, first history event and personal notification in one transaction. A second request for the same pair conflicts with the database constraint.
- React reloads the scoped workspace. `progress.tsx` renders the new timeline. Officer actions follow the same pattern with stricter permissions, valid stage transitions and audit records.

## Model and trade-offs

[Architecture and schema](docs/ARCHITECTURE.md) · [API examples](docs/API.md) · [Verification](docs/TEST_RESULTS.md)

A user can have one student profile. A company can offer many drives. Students and drives form a many-to-many relationship through applications. A separate saved-drives table distinguishes interest from a submission. Skills and allowed branches have individual rows. The application retains its current stage for quick filtering, and history keeps earlier stages. This intentional duplication requires both writes in one transaction.

The single FastAPI service and PostgreSQL database are easy to run locally. The browser computes charts from records it is authorized to receive. The officer workspace can become large. As a next step, aggregate results in SQL, paginate lists and preserve old package and branch values for historical analysis.

## Explaining Pia in an interview

Try “Find Ananya Nair” followed by “Show her applications.” The first message resolves to a student ID. The second reuses that ID and filters current applications. A small text classifier scores candidate topics using weighted words and character trigrams. A trigram is a sequence of three characters. Similar words can share features even with a typo.

Show how “Verify Ananya Nair” prepares a review. An explicit confirmation is required. The API checks the officer role again and compares the reviewed academic fields with the locked row. If a student changed their CGPA while the officer was reading, the stale review fails. The optional local language model can write prose but cannot call placement tools. This separation limits the effect of mistaken or invented instructions.

## 25 technical questions and answers

1. **Why choose PostgreSQL for this project?** Relationships, integrity constraints, transactional writes and concurrent users are central to a placement workflow. PostgreSQL gives us foreign keys, precise decimals, uniqueness and row locking.
2. **What does SQLAlchemy do?** It maps Python classes to relational tables and builds parameterized SQL. Its session tracks changes and coordinates a transaction. PostgreSQL enforces constraints even when the ORM is bypassed.
3. **What does Alembic do?** A versioned migration creates or changes the schema. The revision table records the current version. The tests upgrade, downgrade and upgrade a temporary schema, then check for differences against the models.
4. **Why normalize student skills?** A comma-separated string makes exact membership and duplicate prevention harder. A row per student and skill lets a composite primary key identify the pair.
5. **What is the difference between authentication and authorization?** Authentication determines who signed in. Authorization determines whether that account can perform this action on this record. A student can authenticate successfully and still receive 403 for a classmate's résumé.
6. **How is a password stored?** The server uses pwdlib with Argon2 to generate a salted password hash. Login verifies the submitted password against that hash. Password hashes are excluded from workspace responses.
7. **What is in the JWT?** A user ID, session identifier, issuer, issue time and expiration. A signature lets the server detect tampering. A signed token can be read, so it contains no private file or academic transcript.
8. **Why store a session row when using JWTs?** It supports immediate revocation. Logout deletes the matching session ID. The trade-off is an extra lookup on protected requests.
9. **Why use an HttpOnly cookie?** The browser sends it to the API, and client JavaScript cannot directly read its value. XSS can still cause actions, so untrusted content must be handled carefully.
10. **How are cross-site requests limited?** Writes require a custom header. The middleware rejects cross-site fetches, the session cookie uses strict SameSite and the API has no open CORS policy. A future split-origin client would require a new design review.
11. **What happens after repeated failed logins?** The database tracks recent failures by normalized email and IP. Per-bucket transaction locks serialize checks. Six failures for one email or thirty for an IP in ten minutes cause a temporary 429 response.
12. **Can someone register as an officer?** Public registration rejects unexpected fields and explicitly creates a student. A trusted operator provisions officers using a local command with database access.
13. **Why does changing CGPA remove eligibility?** A student-entered academic change invalidates the prior approval. Until an officer verifies the new details, the student cannot make fresh submissions. Previous applications remain historical records.
14. **Why check eligibility twice?** A listing can become stale between the initial read and the Apply click. The server loads fresh data and evaluates the rules during the write. Editing a disabled button cannot change that decision.
15. **How are boundary cases handled?** A student with 8.00 meets a minimum of 8.00. One active backlog meets a maximum of one. A request evaluated exactly at the deadline is late. The rule tests check these cases explicitly.
16. **What is a race condition here?** Two requests can both observe that an application is absent. A unique constraint on student ID and drive ID allows one insert to succeed. The other receives a 409. The concurrency test uses two clients and a barrier.
17. **What do the shared locks protect?** Applying reads the drive and profile with shared locks. Other students can also read the drive. A conflicting drive edit or academic change waits until the application transaction releases its locks.
18. **What is the difference between flush and commit?** Flush sends pending SQL to the database and can reveal a uniqueness error. Commit makes the entire transaction durable, including the history and notification. A failure before commit can still roll back the insert.
19. **How do indexes help?** The composite unique index supports student-first application lookups. A separate drive index supports employer-side lists. Each extra index consumes space and adds work to writes. Check actual query plans before adding more.
20. **Why store stage history?** A single status cannot answer when a student was shortlisted or whether a rejected candidate reached interviews. Timestamped transitions support a timeline and conversion metrics.
21. **How do private results stay private?** An officer sets a terminal status, then publishes it separately. The student projection removes the unpublished final history entry and exposes the previous visible stage. The result notification is created at publication.
22. **What happens when a résumé is uploaded?** The endpoint bounds the stream to 2 MiB, checks media type, structure, encryption, page count and common active content markers, then stores the bytes separately. A production system would also need isolation and malware scanning.
23. **Why are selection rate and placement count different?** Selection rate divides published offers by applications. The branch chart counts unique students who have an offer. One student may contribute multiple offers and only one placement.
24. **How do you test across roles?** Use independent browser contexts for student and officer sessions. Submit an application, schedule an interview, check that a draft result remains invisible, publish it and check the student's timeline again.
25. **What would you change for a university-wide rollout?** Start with campus identity, verified academic data, HTTPS, operational monitoring, backups and file scanning. Introduce pagination and server-side aggregates based on measured latency and payload size. Define who may see each campus or department.

## Three features to build yourself

### 1. Explain pending eligibility

Keep the official eligibility check. Compute a separate count of open, unapplied drives that meet all academic criteria except verification. Show a message such as “10 possible matches awaiting verification.” Keep the Apply button disabled. Write a test proving a student still cannot submit before verification.

### 2. Prevent interview clashes

Check for overlapping times when scheduling. Start with a fixed 45-minute duration. Add tests for back-to-back slots, rescheduling and overlapping requests for the same student. Decide how simultaneous officer actions should be serialized.

### 3. Preserve offer values

Add an Alembic migration for the package and branch at publication. Populate both in the publish transaction. Change an opening's current salary and show that the historical offer chart is unchanged. Document what to do with older published records that have no reliable snapshot.
