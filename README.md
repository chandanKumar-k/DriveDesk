# DriveDesk

A single-campus placement platform for students and placement officers. Students can see exactly why a drive is open to them, apply once and track every round. Officers can verify academic records, manage openings, schedule interviews and release decisions.

**React · TypeScript · FastAPI · PostgreSQL · SQLAlchemy · Alembic · Playwright**

![DriveDesk landing page with the two demo roles and current openings](docs/images/home.png)

[Architecture](docs/ARCHITECTURE.md) · [Database diagram](docs/schema.svg) · [API guide](docs/API.md) · [Verification](docs/TEST_RESULTS.md) · [Interview guide](INTERVIEW_GUIDE.md)

## Run on Windows 11

Everything runs locally. The first installation downloads open-source packages. No cloud account or API key is needed.

1. Install [Python 3.12](https://www.python.org/downloads/windows/) with the Python launcher, [Node.js 24](https://nodejs.org/) with npm, and [PostgreSQL 16](https://www.postgresql.org/download/windows/) with the server. Remember your PostgreSQL administrator password and port. The usual administrator is `postgres` and the usual port is `5432`. Stack Builder is optional.
2. Extract the ZIP. Open the **DriveDesk** folder that contains `start.py`. Click the Explorer address bar, type `powershell` and press Enter.
3. Check that Python and Node are available, then launch the application.

```powershell
py -3.12 --version
node --version
npm.cmd --version
py -3.12 start.py
```

At the first prompt press Enter for the standard port, then Enter for the standard administrator name. Enter the local PostgreSQL password in the terminal. The characters stay hidden. The launcher uses that administrator connection once to create a randomly named restricted login and two new databases. It saves the application credentials and a generated JWT secret in `backend/.env`. Keep this file private. The administrator password is never written there.

The launcher installs dependencies into `.venv` and `frontend/node_modules`, builds the frontend, applies the database migration and loads a fictional campus. Open **[http://127.0.0.1:8000](http://127.0.0.1:8000)** if your browser does not open automatically. Keep the PowerShell window running. Use Ctrl+C to stop, then `py -3.12 start.py` to restart. Your changes persist.

If you prefer to supply two existing, empty, local databases, copy `backend/.env.example` to `backend/.env` first. Fill in both PostgreSQL URLs, uncomment `TEST_DATABASE_URL`, give the test database a different name ending in `_test`, and use a different random secret of at least 32 characters. Generate one with `py -3.12 -c "import secrets; print(secrets.token_urlsafe(48))"`. Use `DEMO_MODE=true` only for a disposable local demo. The application login must own its databases or be allowed to create schemas and tables. The helper skips provisioning when it finds `backend/.env`.

## Try a placement cycle

The demo starts with **60 fictional students, 15 companies and 24 drives**. Dates are calculated when seeded. Screenshots and all example outcomes are synthetic. Use fictional profiles and sample PDFs only. Both demo accounts are shared by design.

| Demo button | Email | Local password |
| --- | --- | --- |
| Student demo | `student@demo.example` | `StudentDemo!26` |
| Officer demo | `officer@demo.example` | `OfficerDemo!26` |

1. Open **Student demo → Placement drives**. Find **Backend Engineer at Orbitline**. Save it, open **View details** and apply. Open **Applications** to see the first timestamp. Try an **Ineligible** drive to see the reasons.
2. Sign out with the icon at the bottom of the sidebar. Choose **Officer demo → Applicants**. Search for `student@demo.example` and open the Orbitline application. Advance it to **Under review**, then **Shortlisted**. Each step saves a timeline event.
3. Continue through **Online assessment** and **Technical interview**. Schedule a future time and venue. Use a separate private browser window to sign in as the student and click **Refresh data** to see the interview. Separate windows in one browser profile normally share the same session.
4. Move to **HR interview**, then **Selected**. The decision is final but remains private to officers until **Publish result**. Publish it and refresh the student dashboard. In **Analytics**, filter by branch and examine the denominators.
5. For a new account, use **Get started**. An officer must open **Students**, review the academic record and choose **Verify profile**. Changing university, degree, branch, CGPA, graduation year or backlogs requires fresh verification. Changing only the name or skills does not.

The same student can apply once per drive. The deadline is exclusive. A drive with applications can be closed by editing its deadline to a past time. Deleting it would erase the link to historical applications, so the API refuses that operation.

## Meet Pia, the officer assistant

Choose **Officer demo → Ask Pia** in the bottom-right corner. Select a starter or type a request. The officer's name at the bottom left and initials at the top right open the same [profile](docs/images/officer-profile.png) with email, role, unread notifications and recent activity. On a phone the name is inside the menu.

![Pia with placement questions and shortcuts](docs/images/pia.png)

| Try asking | What to expect |
| --- | --- |
| Give me a daily brief | Pending academic reviews, approaching deadlines, interviews and new applications |
| Find Ananya Nair | A profile summary. Follow up with “Show her applications” or “Which drives can she apply to?” |
| Who needs verification? | A list of pending records. Open the student or ask “Verify Ananya Nair” to [review the details](docs/images/pia-review.png) before confirming |
| Show CSE students with CGPA above 8 and no backlogs | Matching students from the roster |
| Export Orbitline applicants | Choose the opening, review the data scope and confirm the full-drive CSV |
| Add company Cedar Tools in Robotics | Company name and sector ready for confirmation |
| Shortlist application #173 | A proposed transition when that application is under review |
| Schedule interview for application #316 tomorrow at 2 pm in Room 42 | Editable time and venue for the current interview round |
| Draft an interview reminder | Choose a booking for a personalized reminder draft with the current date, time, location and role. No message is sent. |

**Try a CGPA review with both accounts.** In the student demo open **My profile**, change the CGPA from 8.62 to 9.50 and save. Sign out without reloading, open the officer demo and ask Pia “Find Aarav Rao” followed by “Verify him.” Check all the displayed academic fields against the fictional record before checking the box and pressing **Verify profile**. Switch back to the student to see the updated eligible drives.

The examples use the fresh fictional seed. Status changes can make an example inapplicable. Use the current IDs in the results. The chat keeps recent turns in browser memory. **New chat** clears the conversation. Closing the panel keeps it available until you sign out or reload. An officer must check the official academic record separately. Pia cannot authenticate transcripts or independently decide which candidates to hire.

**How the language features work.** Placement tasks use a small local text classifier with explicit rules for actions and filters. It works offline in the HTML demo. It understands a limited set of campus requests and may ask you to rephrase. Always check the record, time, and scope before confirming. The demo resets on refresh. The full installation saves changes in PostgreSQL.

**Optional local writing.** In the full installation only, start Ollama on the same machine as FastAPI with an installed, local-only model. Set `OLLAMA_MODEL` in `backend/.env` to its exact installed name, restart DriveDesk, then open Pia and choose the pen icon. Ask for a draft such as “Write a polite interview reminder with placeholders for date and venue.” This sends the text you enter to the configured model. Keep identifying information out of prompts. The model gets no dashboard data or action tools. Check drafts before using them. Leave the variable blank to disable this feature. Model weights are not bundled and no paid key is required.

## Screens

| Student overview | Placement officer overview |
| --- | --- |
| ![Student recommendations and interviews](docs/images/student.png) | ![Officer overview](docs/images/officer.png) |
| **Drives and eligibility** | **A published result** |
| ![Available drives](docs/images/drives.png) | ![Application timeline](docs/images/timeline.png) |

![Dark mode placement analytics](docs/images/analytics.png)

[Mobile view in dark mode](docs/images/phone.png) · Both themes are available throughout the app.

## Developer workflow

From the root folder, prepare once without starting a server. The commands below avoid requiring a PowerShell activation script.

```powershell
py -3.12 start.py --prepare-only
$env:Path = "$PWD\.venv\Scripts;$env:Path"
Set-Location backend
python -m alembic current
python -m alembic check
python -m pytest -q
Set-Location ..\frontend
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:e2e
Set-Location ..
```

Tests use a separate PostgreSQL database and a unique temporary schema per run. Playwright starts its own server on port 8765. To refresh the screenshots, set `$env:CAPTURE="yes"` before the browser tests. Remove it afterwards with `Remove-Item Env:CAPTURE`.

For hot reload, open two PowerShell terminals in the root folder after setup.

```powershell
# Terminal A
Set-Location backend
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --no-proxy-headers
```

```powershell
# Terminal B
Set-Location frontend
npm.cmd run dev
```

Open the address Vite prints, normally `http://127.0.0.1:5173`. Vite proxies `/api` to FastAPI. For the standard launcher, FastAPI serves the built frontend and API on the same port.

### Manual setup without the launcher

With a properly configured `backend/.env` and Python, Node and PostgreSQL installed, run these commands from the root.

```powershell
py -3.12 -m venv .venv
$env:Path = "$PWD\.venv\Scripts;$env:Path"
Set-Location frontend
npm.cmd ci
npm.cmd run build
Set-Location ..\backend
python -m pip install -r requirements.txt
python -m alembic upgrade head
# Only with DEMO_MODE=true and a fresh demo database
python -m app.seed
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers
```

Seeding again leaves existing users and records untouched. For a blank installation set `DEMO_MODE=false`, skip the seed command and run `python create_officer.py` in `backend` with the virtual environment active. Only someone with local database access can use this command. Disabling demo mode hides demo shortcuts but existing accounts remain. Use a fresh database for non-demo work.

## Source map

| Path | Responsibility |
| --- | --- |
| `frontend/src/public.tsx`, `Campus.tsx` | Landing page, original campus illustration, account forms |
| `frontend/src/main.tsx`, `model.ts`, `shared.tsx` | Routing, typed API client, session, theme, common UI |
| `frontend/src/drives.tsx`, `progress.tsx`, `students.tsx` | Drives, status tracking, profiles, alerts and officer actions |
| `frontend/src/assistant/`, `OfficerProfile.tsx` | Pia's classifier, action confirmation, chat UI and account shortcuts |
| `backend/app/assistant.py` | Officer-only local drafting adapter |
| `frontend/src/analytics.tsx` | Recharts and calculations using the officer's records |
| `backend/app/auth.py`, `schemas.py` | Identity, login throttling and validation |
| `backend/app/rules.py`, `operations.py` | Eligibility, applications, decisions, interviews and private files |
| `backend/app/workspace.py` | Role-scoped dashboard read model |
| `backend/app/models.py`, `backend/migrations` | PostgreSQL schema and revision history |
| `backend/tests`, `frontend/e2e` | Unit, API and browser regression tests |

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| `py` or `npm` is missing | Reopen PowerShell after installing Python and Node. Use `py -0p` to list Python versions. If `python --version` shows Python 3.12, `python start.py` also works. |
| `npm.ps1` is blocked | Use `npm.cmd` and `npx.cmd`. No system execution-policy change is required. |
| PostgreSQL connection refused | Run `Get-Service *postgres*`, check the service is running, then confirm the installation port. The password prompt is for the database administrator. |
| Existing environment variables detected | The launcher refuses to mix an external database configuration with `backend/.env`. Open a clean terminal or use the manual instructions. |
| Port already in use | Stop the previous DriveDesk terminal with Ctrl+C. Run `Get-NetTCPConnection -LocalPort 8000` to identify another listener. |
| Login loops or 401 | Use one hostname consistently. For local HTTP keep `COOKIE_SECURE=false`. Sign in again after a two-hour session expires. |
| 429 after repeated sign-in attempts | Let the ten-minute failure window expire before retrying. |
| Empty listings or stale deadlines | Check the demo flag and database. The seed never overwrites existing records. Officers can extend deadlines or add openings. |
| PDF upload rejected | Export a plain, unencrypted PDF of 1–10 pages, at most 2 MiB. A renamed file will fail. |
| Browser tests cannot start | Build first, put `.venv\Scripts` on PATH, install Playwright Chromium and check `TEST_DATABASE_URL` and port 8765. |

## Scope

This is a local placement project for one campus. It uses in-app notifications and manual refresh for changes from other sessions. No email, external recruiting APIs, telemetry, online hosting, Docker or CI setup is required. For boundaries, privacy considerations and future work, see [the architecture notes](docs/ARCHITECTURE.md).
