# Phase 0 Research: Meeting Action Tracker (MAT)

All Technical Context items were fixed by the assignment constraints or resolved below; no
`NEEDS CLARIFICATION` items remain. Package versions were checked against the public registries on
2026-12-01 (Vite 8.4, React 19.3, React Router 7.18, `@dnd-kit/core` 6.3, Vitest 5.1, FastAPI 0.165,
Uvicorn 0.55, Pydantic 2.14, pytest 9.2). Exact versions get locked by `package-lock.json` and pinned
in `requirements.txt` at implementation time.

## 1. Frontend stack

- **Decision**: React 19 with Vite, plain JavaScript (JSX), no TypeScript.
- **Rationale**: Assignment requires React with Vite recommended. Plain JavaScript avoids a type layer in a small demo (constitution principle II). Requires Node.js 22.12 or newer, because Vitest 5 and jsdom 31 need it (Vite 8 alone needs 20.19 or newer); recorded in `engines` in `frontend/package.json`.
- **Alternatives considered**: TypeScript (safer refactoring, extra setup and typing for no grading benefit); Next.js (not requested, heavier).

## 2. Backend stack

- **Decision**: Python 3.12, FastAPI, Uvicorn, Pydantic v2.
- **Rationale**: Assignment requires a Python REST API with FastAPI recommended. Pydantic gives request validation and an automatic OpenAPI document for free. Python 3.12 matches the installed interpreter and Render's supported versions.
- **Alternatives considered**: Flask (needs extra code for validation); Django REST (far heavier).

## 3. Storage

- **Decision**: Two module-level dictionaries (meetings, tasks) in the backend process, guarded by a `threading.Lock`; run exactly one Uvicorn worker.
- **Rationale**: Assignment mandates in-memory storage; spec accepts data loss on restart. FastAPI runs plain `def` endpoints in a thread pool, so a lock prevents lost updates when two users write at once (spec edge case). More than one worker would give each worker its own data, so the start command pins a single worker.
- **Alternatives considered**: SQLite or files (forbidden: no database, and Render's free disk is ephemeral); Redis (extra service, not needed).

## 4. API style and shape

- **Decision**: REST with JSON, resource-oriented, 7 operations (see `contracts/openapi.yaml`): health check, list meetings, create meeting, get meeting with tasks, add task, list tasks by assignee, change task status.
- **Rationale**: Matches the screens one to one. Task status uses `PATCH /api/tasks/{id}` with only a `status` field, which makes "no edit, no delete" structural: no endpoint exists for other changes.
- **Alternatives considered**: One `GET /api/state` blob (simpler but wasteful and poor contract); GraphQL (overkill); WebSockets (spec says next-load visibility is enough).

## 5. Previous Meetings filtering and "today"

- **Decision**: `GET /api/meetings?before=YYYY-MM-DD`. The frontend passes the viewer's local date; the backend returns only meetings dated strictly before it, sorted by date descending (ties: newest created first), with total task count.
- **Rationale**: Implements the approved rule and the defaulted "viewer's local date" with a testable, deterministic backend that never reads the server clock (Render servers run in UTC and would disagree with a viewer's local day).
- **Alternatives considered**: Server clock (wrong near midnight for non-UTC users); filtering entirely in the browser (works but moves a tested business rule out of the backend).

## 6. Calendar rendering

- **Decision**: Meeting dates are date-only values (`YYYY-MM-DD`) everywhere: the backend uses a date-only type and rejects date-time strings, and the frontend never gives a `YYYY-MM-DD` string to `new Date(string)` (which reads it as UTC and can shift the day). Hand-written month grid using the browser's `Date`, with local dates built from year, month, and day numbers; the frontend loads all meetings once and groups them by date; navigation only changes the displayed month.
- **Rationale**: A month grid is about 40 lines of logic; a calendar library would be far larger than the feature. Volume is tiny, so client-side grouping is fine. Dates travel as `YYYY-MM-DD` strings and are never converted through UTC, to avoid off-by-one-day errors.
- **Alternatives considered**: FullCalendar or react-big-calendar (large, hard to style, unnecessary).

## 7. Drag and drop

- **Decision**: `@dnd-kit/core` with pointer, touch, and keyboard sensors.
- **Rationale**: Native HTML5 drag and drop does not work with touch on phones, and the spec requires every screen to be usable at phone width (FR-041, SC-008). dnd-kit is small, maintained, and needs no other dependency. It is the one non-essential library added for a stated requirement.
- **Alternatives considered**: Native HTML5 drag and drop (no touch support); react-beautiful-dnd (deprecated); a "move to" dropdown fallback (rejected: spec asks for drag).
- **Behavior**: Optimistic move, then `PATCH`; on failure the card returns to its column and an error is shown (FR-032).

## 8. Routing and hosting of the single-page app

- **Decision**: React Router with routes `/` (name entry), `/calendar`, `/meetings/:id`, `/my-tasks`, `/previous`; `vercel.json` rewrites every path to `index.html`.
- **Rationale**: Meeting details and Back/links need real URLs, and page refresh must not 404 on Vercel.
- **Alternatives considered**: Hand-rolled view state with no URLs (breaks refresh and deep links); hash routing (works without rewrites but uglier).

## 9. Current name handling

- **Decision**: The current name is stored in the browser's `localStorage` under a single key and exposed through a small React context. "Not you? Switch" clears it. If no name is set, every route redirects to Name Entry.
- **Rationale**: Spec FR-038 allows only the current name on the device. This is not authentication: the backend never sees or checks it except as a query parameter for My Tasks.
- **Alternatives considered**: `sessionStorage` (would re-ask on every new tab); cookies (unneeded).

## 10. Error, loading, and cold-start behavior

- **Decision**: A single `fetch` wrapper turns responses into data or a readable error. Screens show a loading state; if a request takes longer than about 3 seconds a "waking up the server, this can take up to a minute" message is added. Network failures show an error with a Retry action.
- **Rationale**: Render free instances sleep after idle time and the first request can be very slow (spec edge case, FR-040).
- **Alternatives considered**: A keep-alive pinger (against free-tier intent and extra moving parts); automatic retries (hide real failures).

## 11. CORS and configuration

- **Decision**: Backend reads `CORS_ORIGINS` (comma-separated exact origins, no trailing slash) and allows those origins plus `http://localhost:5173` for local development. It allows the methods `GET, POST, PATCH, OPTIONS` and the `Content-Type` header, and does not use cookies or credentials. Frontend reads `VITE_API_BASE_URL` at build time and removes any trailing slash.
- **Rationale**: Frontend and backend are on different domains (Vercel and Render), so the browser blocks calls unless the backend allows the frontend origin. JSON `POST` and `PATCH` requests trigger a browser preflight (`OPTIONS`) request, and the CORS middleware allows only `GET` unless told otherwise, so the allowed methods and the `Content-Type` header must be listed or meeting creation, task creation, and drag and drop would fail on the deployed site while working locally. Environment variables keep URLs out of the code. Vercel preview URLs are different origins and are not allowed unless added to `CORS_ORIGINS`.
- **Alternatives considered**: Wildcard origin (acceptable for a demo, but an explicit origin is just as easy and safer); a proxy rewrite on Vercel (adds coupling and an extra hop).

## 12. Validation and error format

- **Decision**: All errors from the backend use `{ "detail": "<readable message>", "field": "<field name or null>" }`. Required text fields are rejected when empty or whitespace-only; stored text is kept as typed (no trimming or case changes), so names match exactly. Business-rule failures (assignee not an attendee, meeting with no attendees) also return 422 with this shape. Unknown ids return 404.
- **Rationale**: One predictable shape lets the UI show messages next to the right field and keeps the contract short.
- **Alternatives considered**: Pydantic's default list-style error body (harder to display).

## 13. Testing tools

- **Decision**: pytest with FastAPI's test client for the backend; Vitest and React Testing Library for the frontend; manual two-browser acceptance for drag and drop and cross-device sharing.
- **Rationale**: Covers business rules and the 14-step flow automatically at the API level, and keeps UI tests focused on rules visible to the user. Vitest integrates directly with Vite.
- **Alternatives considered**: Playwright end-to-end (best fidelity for drag and two browsers, but more setup than the assignment calls for; can be added later if time allows).

## 14. Deployment

- **Decision**: `render.yaml` blueprint for the backend (root `backend`, free plan, health check `/health`, single worker); Vercel project with root `frontend` and an SPA rewrite for the frontend. Backend deployed first, then frontend, then `CORS_ORIGINS` updated. `PYTHON_VERSION` is pinned to the full version `3.12.10`; confirm Render accepts it at deploy time.
- **Rationale**: Both are required by the assignment. A blueprint file makes the Render setup reproducible and visible in the repository.
- **Risks noted**: Cold starts (documented in README); in-memory data reset on restart or redeploy (accepted); deployment needs the user's accounts and a pushed GitHub repository.
