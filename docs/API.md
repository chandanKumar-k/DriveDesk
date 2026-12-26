# DriveDesk API

[Project home](../README.md) · [OpenAPI JSON](openapi.json) · [Interactive docs on your running local server](http://127.0.0.1:8000/docs)

The base URL is `http://127.0.0.1:8000/api`. Send JSON except for the PDF upload. All write requests require the header `X-DriveDesk: 1`. The browser receives an HttpOnly `dd_session` cookie from successful registration or login. Its path is `/api`. Clients must retain this cookie. For the interactive docs, call login first on the same host. The interactive docs UI can require internet access to load Swagger assets. The JSON specification and application work locally.

## Example in PowerShell

Use the local demo database. This example reads the dashboard and signs out without creating an application.

```powershell
$base = "http://127.0.0.1:8000/api"
$headers = @{ "X-DriveDesk" = "1" }
$login = @{ email = "student@demo.example"; password = "StudentDemo!26" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$base/login" -SessionVariable demo -Headers $headers -ContentType "application/json" -Body $login
$desk = Invoke-RestMethod -Uri "$base/desk" -WebSession $demo
$desk.drives | Select-Object title, deadline, min_cgpa, reasons
Invoke-RestMethod -Method Post -Uri "$base/logout" -Headers $headers -WebSession $demo
```

## Routes

All paths below are relative to `/api`. Replace `{id}` with the numeric primary key of the resource immediately before it. The OpenAPI document names this parameter `key`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | Verify connectivity to the migrated users table |
| GET | `/config` | Public | Open listings, accepted branches and demo flag |
| POST | `/register` | Public | Create a student from profile, email and password. Returns 201 and signs in |
| POST | `/login` | Public | Verify email and password. Set a two-hour session |
| POST | `/logout` | Signed in | Revoke this session and expire its cookie |
| GET | `/desk` | Signed in | Role-scoped dashboard data |
| POST | `/notifications/read` | Signed in | Mark all notices for this account as read |
| PUT | `/profile` | Student | Replace your own profile. Returns the verification flag |
| PUT | `/resume` | Student | Replace your own résumé with raw `application/pdf` bytes |
| GET | `/students/{id}/resume` | Owner or officer | Download the current PDF as an attachment |
| POST | `/drives/{id}/save` | Student | Toggle a bookmark. Returns `saved` |
| POST | `/drives/{id}/apply` | Student | Recheck eligibility and create one application. Returns 201 with ID |
| POST | `/companies` | Officer | Create using name and sector |
| PUT | `/companies/{id}` | Officer | Replace name and sector |
| DELETE | `/companies/{id}` | Officer | Remove a company without drives |
| POST | `/drives` | Officer | Create an opening with criteria |
| PUT | `/drives/{id}` | Officer | Replace the opening and criteria |
| DELETE | `/drives/{id}` | Officer | Remove a drive without applicants |
| GET | `/drives/{id}/export` | Officer | Download CSV for all applicants on that drive, including internal status |
| POST | `/assistant/draft` | Officer | Optional local model. Accepts one `text` string of 1–1200 characters. Returns draft text only |
| POST | `/students/{id}/verify` | Officer | Verify the current academic profile |
| POST | `/applications/{id}/stage` | Officer | Submit one permitted `status` |
| PUT | `/applications/{id}/interview` | Officer | Set a future `starts` and a `venue` for the current interview stage |
| POST | `/applications/{id}/publish` | Officer | Release a final decision once |

## Request examples

Student registration needs at least 12 password characters including a letter and a digit. For profile updates omit email and password. Unknown properties such as `officer` and `verified` are rejected.

```json
{
  "name": "Sample Student",
  "email": "sample@demo.example",
  "password": "SampleOnly2026!",
  "university": "Cedar Valley University",
  "degree": "B.Tech",
  "branch": "CSE",
  "grad_year": 2028,
  "cgpa": 8.25,
  "backlogs": 0,
  "skills": ["Python", "SQL"]
}
```

For a drive, choose a company ID from the officer workspace, a year that matches the intended cohort and a deadline with a time zone. Packages use ₹ LPA.

```json
{
  "company_id": 1,
  "title": "Backend Engineer",
  "location": "Bengaluru",
  "description": "Build internal recruiting tools.",
  "package": 14,
  "deadline": "2028-01-15T18:00:00+05:30",
  "min_cgpa": 7.5,
  "max_backlogs": 0,
  "grad_year": 2028,
  "branches": ["CSE", "ISE"]
}
```

A stage request such as `{"status":"Shortlisted"}` succeeds only if allowed from the current status. An interview accepts `{"starts":"2028-02-01T11:00:00+05:30","venue":"Career centre, room 3"}`. Use a future date when trying the example.

## Assistant requests

The browser resolves placement questions against `GET /desk`. Confirmed actions use the same officer endpoints as the forms. No model output is accepted as a command. For verification the UI sends a snapshot of `university`, `degree`, `branch`, `cgpa`, `grad_year` and `backlogs`. For interview scheduling Pia sends `expected_round`, `previous_start` and `previous_venue`, with nulls for a new slot. The server locks the record and checks the supplied values. Stale confirmations receive 409. Request the record again and review it.

The `writing_enabled` flag on `/desk` is true only for officers with a configured local model. `POST /assistant/draft` accepts a body such as `{"text":"Draft a short interview invitation with placeholders."}`. Disabled, invalid or unavailable local model responses return 503. Placement tools stay available.

## Dashboard response

`user` describes the signed-in identity. `students` contains only the student's own profile or the officer's campus roster. `companies` and `drives` describe jobs. Student drives include all eligibility failures in `reasons` plus the `saved` flag. `applications` includes history, publication time and allowed next stages for officers. Students see their own applications with unpublished final decisions filtered out. `interviews` is scoped to those applications. `notices` holds at most the latest 100 personal notices. `logs` returns up to 250 recent audit actions for officers and is empty for students.

## Error handling

The API normally returns a JSON `detail` message on failure. Common responses include 401 for expired or absent sessions, 403 for failed authorization or origin checks, 404 for missing records, 409 for conflicts, 413 for oversized uploads, 415 for wrong media types, 422 for failed validation or eligibility, and 429 for throttled login attempts. A 429 includes a Retry-After value of 600 seconds. The login throttle uses six failed attempts per email or thirty per IP in a ten-minute window.
