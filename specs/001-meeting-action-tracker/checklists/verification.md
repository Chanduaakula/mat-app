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

_To be filled in (T067)._
