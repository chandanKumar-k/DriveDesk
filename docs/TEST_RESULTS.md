# DriveDesk verification

Run date 26 December 2026. All records were fictional. The test environment used Linux, Python 3.12.16, PostgreSQL 16.2, Node 24.24.0, npm 11.21.3 and headless Chromium through Playwright. See [the README](../README.md) to repeat these checks.

| Check | Result | Evidence |
| --- | --- | --- |
| `python -m pytest -q` | 27 passed in 7.78 seconds | [API and database tests](../backend/tests/test_api.py), [rules tests](../backend/tests/test_rules.py), [officer assistant](../backend/tests/test_assistant.py) |
| Alembic | Passed | [Fixture](../backend/tests/conftest.py) upgraded, downgraded to base, upgraded again and checked model drift. Revision 0001 at head, no new operations |
| Seed | Passed | One campus with 60 students, 15 companies, 24 drives, 417 applications and 52 scheduled interviews. Running the setup again preserved existing data |
| `npm run lint` | Passed | ESLint on React source |
| `npm run typecheck` | Passed | TypeScript no-emit check |
| `npm run build` | Passed | Production Vite assets emitted, including separate analytics and chart bundles |
| `npm run test:e2e` | 12 passed in 46.7 seconds | [Playwright flows](../frontend/e2e/flows.spec.ts) and [Pia](../frontend/e2e/pia.spec.ts) against the built UI and FastAPI with an isolated PostgreSQL schema |
| Local launcher | Passed on Linux | Clean extraction, fresh virtual environment, pip install, npm ci, build, local role and database creation, migrations and seed via `start.py --prepare-only` |

## Checks worth reproducing

- **Concurrent submission** — two authenticated clients hit the same opening together. One request returned 201, the second 409, and exactly one application existed.
- **Permissions** — attempts to submit officer privileges, read a different student's résumé, export as a student, or use a revoked session failed. The private PDF round trip preserved the file bytes.
- **Boundaries** — CGPA and backlog equality are accepted. The deadline itself is excluded. Unverified records, the wrong branch, a mismatched graduation year and excess backlogs block eligibility.
- **Decisions** — an unpublished terminal result remained absent from the student's visible history. Publishing released it and prevented a second publication.
- **Academic review** — changing a student's CGPA to 9.50 suspended new eligibility. After officer verification, one additional drive became eligible and all other dashboard counts were preserved.

## Browser coverage

1. Landing page, theme persistence, FAQ and phone navigation at 390 × 844.
2. Saved opportunities, search, eligibility, applying, timeline, interviews, notifications, profile and logout.
3. Officer company and opening management, applicant progression, interview rescheduling, publishing, CSV export, analytics and audit.
4. Registration, officer verification, password login and student eligibility.
5. Two independent browser contexts following a new application through all rounds, scheduling and offer publication.
6. Tablet layout at 820 × 1024, invalid and valid PDF uploads, and officer download with byte comparison.
7. Profile edit, temporary loss of eligibility and officer verification across separate sessions.
8. Both student profile controls and the absence of the officer assistant for students.
9. Both officer profile controls, daily brief, follow-up questions and opening a profile from chat.
10. Ambiguous names, confirmation safeguards, cancellation, a verified academic record and an unsupported destructive request.
11. Shortlisting and duplicate prevention, interview rescheduling, a contextual reminder draft, company creation and selecting one opening for a CSV.
12. Officer profile and assistant at 390 × 780 in dark mode.

The [screenshots](images/) came from a running browser connected to the full application. Screenshots reflect different points in the test sequence, so counts can differ from the initial seed.

The separate downloadable offline HTML preview was also exercised in Chromium. Nine preview checks passed in 22.0 seconds. They covered navigation, student actions, officer actions, role switching, reset and the five Pia scenarios. A separate browser run reproduced 9 → 0 → 10 eligible drives for the fresh demo student by changing CGPA to 9.50, finding Aarav Rao through Pia, asking “Verify him” and explicitly confirming. The counts for applications, interviews and offers stayed at 6, 2 and 1. The preview has no server authentication, persistent records or real document upload.

## Limitations

The optional writing adapter was tested with a simulated local model response, including an invalid response. A live Ollama model was unavailable. The placement classifier, confirmation prompts and actions were exercised without an external AI service.

The backend run emitted one Starlette deprecation warning for its HTTPX test client. The fresh installation also reported an ESLint 9 deprecation notice. There were no failed tests on the final runs. Windows 11, Edge, Firefox, Safari, physical mobile devices, production load, accessibility certification and independent security review were outside this test environment. No public deployment or GitHub push was performed.
