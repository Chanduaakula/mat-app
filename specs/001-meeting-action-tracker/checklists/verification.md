# Verification Results: Meeting Action Tracker (MAT)

Results of automated and manual checks. Filled in during implementation (T055, T057, T064, T067,
T068). Gaps are recorded honestly rather than hidden.

## Automated test results

Run on 2026-12-01 (T055).

| Suite | Command | Result |
|---|---|---|
| Backend (pytest) | `pytest` in `backend/` | 112 passed |
| Frontend (Vitest) | `npm test` in `frontend/` | 122 passed (15 test files) |

Highlights: required-field and exact-name rules; assignee must be an attendee; date-only validation
(date-times and impossible dates rejected); Previous Meetings filter, ordering, and task count;
CORS preflight for POST and PATCH; concurrent task creation and status updates; the scripted
14-step demonstration at API level (`backend/tests/test_demo_flow.py`); date helpers and the
Previous Meetings "before" date in four time zones; the drag-and-drop move decision and a
keyboard drag through the real `@dnd-kit` code with stubbed layout.

### Repository checks before deployment (part of T068)

Done on 2026-12-01; the live-service part of T068 is still open.

- Both suites and `npm run build` pass again on the final code (112 backend tests, 122 frontend tests).
- `.specify/`, `.claude/` skills, `specs/` (spec, plan, research, data model, API contract, quickstart, tasks, checklists), the constitution, `README.md`, `render.yaml`, and `frontend/vercel.json` are present and tracked.
- No `.env`, virtual environment, `node_modules`, build output, or local settings file is tracked, and a scan of tracked text files found no secret-like values.
- The Git history shows the stages in order: initialization, constitution, specification, clarification, plan, tasks, analysis fixes, then implementation phases 1 to 10.

## Local two-browser demonstration

Run on 2026-12-01 against the local backend and frontend (T057, T058, T056).

**How it was run, and what that does and does not prove.** The checks were driven by a scripted
Chrome (headless, `puppeteer-core`) using two isolated browser sessions with separate storage, one
for Sheba and one for Rahul, with real mouse, touch, and keyboard input. The scripts were throwaway
files kept outside the repository (so no test dependency was added to the project); they are not
reproducible from the repository. The reproducible procedure is the manual table in
[quickstart.md](../quickstart.md). A person has not yet run the demonstration by hand in two
different browser products (for example Chrome and Edge); T064 repeats it on the live services and
should be done by hand as well.

| Check | Result |
|---|---|
| 14-step demonstration (name entry, create meeting with three attendees, three tasks, Rahul sees only his task, real mouse drag To Do to In Progress to Completed with the status kept after reload, Sheba sees Completed, meeting in Previous Meetings with 3 tasks) | 13 of 13 scripted steps passed |
| Name kept after reload; "Not you? Switch" clears it; browser storage holds only `mat.currentName` | Passed |
| Finger (touch) drag on a 390 px phone viewport moves a card and the server holds the new status | Passed |
| Keyboard drag (Space and arrow keys) moves a card and the server holds the new status | Passed |
| Layout at 360 px and 1280 px for Name Entry, Calendar, New Meeting dialog (with a long attendee name), Meeting Details with the Add Task form open, My Tasks, Previous Meetings: no sideways page scroll and every control inside the window | 12 of 12 passed; screenshots inspected for 360 px calendar, dialog, My Tasks and 1280 px calendar, My Tasks |
| Time zones Pacific/Auckland, America/Los_Angeles, Asia/Kolkata, Pacific/Kiritimati (UTC+14), Pacific/Pago_Pago (UTC-11): meetings dated 2026-09-30 and 2026-10-01 show on the same days on the calendar, details, and Previous Meetings; the `before` value sent equals the browser's own local date (for example 2026-12-02 in Kiritimati and 2026-11-30 in Pago Pago while UTC is 2026-12-01) | 5 of 5 passed |
| Backend restart: all meetings and tasks are gone; Previous Meetings and My Tasks show their empty states; an old meeting link shows "Meeting not found" with a Back to calendar link | Passed |

Not covered by these runs, recorded honestly:

- SC-004 and SC-005 (a person reaching the calendar in under 15 seconds; creating a meeting and three tasks in under 3 minutes) are human-speed measures and were not timed with a person. The scripted run completes the whole flow in seconds.
- Blank-input messages (empty name, title, date, task title, assignee) are covered by unit and API tests, not by the browser run.
- Only Chrome was used. Edge, Firefox, and Safari were not exercised.
- At 360 px a long meeting title is truncated inside a calendar cell (for example "Pro..."); it stays tappable and the full title shows on the details page.

## Production build against a Render-style backend

Run on 2026-12-01 (T061, T062). This simulates the deployed setup on one machine: the frontend is
the production build (`npm run build`, served by `vite preview` on `http://localhost:4173`) and the
backend is started as Render will start it (`uvicorn app.main:app --host 0.0.0.0 --port 8000`, one
process) with `CORS_ORIGINS=http://localhost:4173`. The frontend was built with
`VITE_API_BASE_URL=http://localhost:8000/` (deliberately with a trailing slash). The two services
are on different origins, as Vercel and Render will be.

| Check | Result |
|---|---|
| Full 14-step demonstration (same scripted Chrome run as above) against the production build | 13 of 13 scripted steps passed |
| CORS preflight (`OPTIONS`) for `POST` and `PATCH` with `Content-Type` from the allowed origin | 200, `Access-Control-Allow-Origin` set, methods `GET, POST, PATCH, OPTIONS` |
| Same preflight from an unlisted origin (`http://localhost:4174`, `https://evil.example`) | 400, no allow-origin header |
| Real `POST /api/meetings` from the allowed origin | 201 with the allow-origin header |
| Browser on an unlisted origin (`http://localhost:4174`) | Browser blocks the API calls; the app shows "Cannot reach the server" with a Retry button |
| Deep links `/meetings/<id>` and `/my-tasks` opened directly and refreshed on the production build | Passed (note: `vite preview` always falls back to `index.html`, so this does not prove the Vercel rewrite; that is checked in T064) |

`render.yaml` and `frontend/vercel.json` parse correctly. Neither has been exercised on Render or
Vercel yet, so `PYTHON_VERSION` `3.12.10` acceptance and the Vercel Node version are still to be
confirmed at deployment (T063).

## Live two-browser demonstration (Vercel + Render)

_To be filled in (T064)._

## Requirements traceability

Every requirement and success criterion, the check that proves it, and its status (T067).

Abbreviations. Backend tests: `api` = `backend/tests/test_api.py`, `store` = `backend/tests/test_store.py`,
`demo` = `backend/tests/test_demo_flow.py`. Frontend tests (all in `frontend/tests/`): `NameEntry`,
`UserContext`, `App`, `NavBar`, `Calendar` (CalendarPage), `MonthGrid`, `Modal` (CreateMeetingModal),
`Details` (MeetingDetailsPage), `AddTask`, `Kanban` (KanbanBoard), `MyTasks`, `Previous`
(PreviousMeetingsPage), `Status` (StatusMessage), `client`, `dates`. **Browser** = the scripted Chrome
runs described above (local, and the production build against a Render-style backend).
Status: **Verified** = automated test and/or browser run passed; **Pending** = needs the live
deployment; **By absence** = a "must not" requirement shown by review, not by a test.

| Requirement | Proof | Status |
|---|---|---|
| FR-001 Name Entry shown when no name; other screens blocked | `NameEntry` (field shown, other routes redirect), Browser step 1 | Verified |
| FR-002 Name required; blank rejected | `NameEntry` (empty, whitespace-only) | Verified |
| FR-003 Names stored and compared exactly | `UserContext`, `NameEntry` (`rahul`), `api` (exact, case, spaces, symbols), `store` | Verified |
| FR-004 Continue opens the calendar and shows the name | `NameEntry`, Browser step 2 | Verified |
| FR-005 "Not you? Switch" | `NameEntry`, Browser extra step | Verified |
| FR-006 No login, password, registration, or roles | Code review: no such code or dependency exists | By absence |
| FR-007 Monthly grid, current month first | `Calendar`, `MonthGrid`, `dates` | Verified |
| FR-008 Previous and next month | `Calendar` | Verified |
| FR-009 Meetings on their dates, several per day | `MonthGrid`, `api` (calendar list), Browser step 4 | Verified |
| FR-010 "+ New Meeting" button | `Calendar`, Browser step 3 | Verified |
| FR-011 Selecting a meeting opens details | `MonthGrid` (link), Browser step 5 | Verified |
| FR-012 Meetings visible to all users, browsers, devices | `api` (shared between clients), `demo`, Browser steps 6 and 7 | Verified (two sessions of one browser product) |
| FR-013 Pop-up with title, date, attendee tags, Create, Cancel | `Modal`, Browser step 3 | Verified |
| FR-014 Title and date required | `Modal`, `api` (title and date cases), `store` | Verified |
| FR-015 Attendee tags: add, remove, ignore empty, collapse duplicates | `Modal`, `api`, `store` | Verified |
| FR-016 Create saves, closes, shows on its date | `Calendar`, Browser steps 3 and 4 | Verified |
| FR-017 Cancel saves nothing | `Modal`, `Calendar` | Verified |
| FR-018 Past, present, and future dates accepted | `api` (three dates), Browser (10 Sep 2026 is in the past) | Verified |
| FR-019 Details show title, date, attendees, tasks | `Details`, `api`, Browser step 5 | Verified |
| FR-020 "+ Add Task" and Back link | `Details` | Verified |
| FR-021 Task needs title and assignee | `AddTask`, `api`, `store` | Verified |
| FR-022 Assignee must be an attendee; only attendees offered | `AddTask`, `api` (exact match), `store`, Browser step 5 (option list) | Verified |
| FR-023 New task starts as To Do | `api`, `store`, Browser step 5 | Verified |
| FR-024 Anyone can add tasks to any meeting | `api` (second client adds), `demo` | Verified |
| FR-025 No task edit or delete | `api` (PUT/DELETE/PATCH other fields give 404/405 or 422), `Details` (no controls) | Verified |
| FR-026 Empty task list message; no-attendee message | `Details`, `AddTask`, `api` | Verified |
| FR-027 Three columns | `Kanban` | Verified |
| FR-028 Only tasks assigned to the current name | `api`, `MyTasks`, `demo`, Browser step 8 | Verified |
| FR-029 Card shows task and meeting title | `Kanban` | Verified |
| FR-030 Drag a card from any column to any other | `Kanban` (drop decision and a keyboard drag through real dnd-kit), `api` (any status to any), Browser (mouse, touch, keyboard) | Verified |
| FR-031 Status saved and visible to others | `api` (second client sees it), `demo`, Browser steps 9 to 13 | Verified |
| FR-032 Failed save returns the card and shows an error | `MyTasks` (rollback) | Verified in unit test only; no failure was injected in the browser |
| FR-033 Empty My Tasks message | `MyTasks`, Browser (after restart) | Verified |
| FR-034 Previous = before the viewer's local date, all meetings, total task count | `api` (strictly before, no user involved, counts), `Previous` (local date in four time zones), Browser (five time zones) | Verified |
| FR-035 Selecting a previous meeting opens details | `Previous` | Verified |
| FR-036 Most recent first; empty state | `api` (descending, ties), `Previous` (empty), Browser (after restart) | Verified |
| FR-037 Navigation has only three items | `NavBar` (five routes), `App` | Verified |
| FR-038 Data in the shared backend; only the name in the browser | `UserContext` (only one key), Browser extra step (storage keys) | Verified |
| FR-039 Data may be lost on restart | Browser (restart check), README note | Verified |
| FR-040 Loading and error states | `Status`, `client`, error and Retry cases in `Calendar`, `Details`, `MyTasks`, `Previous`; Browser (blocked origin shows the error) | Verified |
| FR-041 Usable at phone and desktop widths | Browser (six screens at 360 px and 1280 px, screenshots inspected) | Verified in Chrome only |
| FR-042 No excluded features | Code and dependency review: no auth, database, notifications, comments, email or calendar integration, task edit or delete, or AI features | By absence |
| FR-043 Past meetings stay on the calendar | `api` (calendar list includes past), Browser (10 Sep 2026 visible) | Verified |
| FR-044 Tasks can be added to and moved in past meetings | `api`, Browser (the demo meeting is in the past) | Verified |
| SC-001 The 14-step demonstration passes | `demo`; Browser 13 of 13 steps locally and 13 of 13 on the production build | Verified locally; **Pending** on the live Vercel and Render services (T064) |
| SC-002 New meeting visible to a second user on their next load | `api`, `demo`, Browser steps 6 and 7 | Verified |
| SC-003 Status change visible to a second user on their next load | `api`, `demo`, Browser steps 11 to 13 | Verified |
| SC-004 First-time user reaches the calendar in under 15 seconds | Not timed with a person; the scripted run completes the step within seconds | **Not measured by a human** |
| SC-005 Meeting plus three tasks in under 3 minutes | Not timed with a person; the scripted run does it in seconds | **Not measured by a human** |
| SC-006 Missing required fields rejected with a message, nothing created | `api`, `store`, `NameEntry`, `Modal`, `AddTask` | Verified (not repeated in the browser) |
| SC-007 No other person's tasks on My Tasks | `api`, `demo`, `MyTasks`, Browser step 8 | Verified |
| SC-008 Every screen works at 360 px and 1280 px | Browser (12 of 12 screen and width checks) | Verified in Chrome only |
| SC-009 Every requirement traceable | This table | Verified |

### Known gaps, stated plainly

- The live deployment on Vercel and Render has not been done or tested (T063, T064). Until it is, SC-001 and the "both services working together" criterion are verified only on one machine.
- No person has run the demonstration by hand in two different browser products. Only Chrome was used.
- SC-004 and SC-005 are not measured with a person.
- The render and Vercel settings (`PYTHON_VERSION` `3.12.10`, Node version, the Vercel rewrite) are unconfirmed until deployment.
- A real touch drag was verified in an emulated phone viewport in Chrome, not on a physical phone.
