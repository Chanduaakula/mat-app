# Implementation Plan: Meeting Action Tracker (MAT)

**Branch**: `master` (feature directory `001-meeting-action-tracker`) | **Date**: 2026-12-01 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-meeting-action-tracker/spec.md`

## Summary

MAT is a small shared meeting and task tracker with six screens and no authentication. The plan is
a two-part web application in one repository: a **React + Vite single-page frontend** (hosted on
Vercel) talking over **REST with JSON** to a **Python FastAPI backend** (hosted on Render) that
keeps all meetings and tasks in **in-memory data structures**. The only data kept in the browser is
the current user's name. Everything else is fetched from the backend on each page load, which
satisfies the shared-data requirement without a database, push channel, or login. See
[research.md](research.md) for the decisions and [data-model.md](data-model.md),
[contracts/openapi.yaml](contracts/openapi.yaml), and [quickstart.md](quickstart.md) for the design.

## Technical Context

**Language/Version**: Python 3.12 (backend); JavaScript (ES2022) with React 19 on Node.js 22.12 or newer (frontend; developed on Node 24; the test tools Vitest 5 and jsdom 31 require it, and `engines` in `frontend/package.json` records it for Vercel)

**Primary Dependencies**: Backend: FastAPI, Uvicorn, Pydantic v2. Frontend: React, React Router, `@dnd-kit/core` (drag and drop, including touch and keyboard), Vite. No UI component library, no state-management library, no date library.

**Storage**: In-memory Python dictionaries inside the backend process, guarded by a lock. No database and no files. Data is lost on restart (accepted by the spec). The browser keeps only the current name.

**Testing**: Backend: pytest with FastAPI's test client (unit, API contract, and a scripted end-to-end run of the 14-step demo). Frontend: Vitest with React Testing Library. Final acceptance: the manual two-browser demo in [quickstart.md](quickstart.md), run locally and again on the deployed services.

**Target Platform**: Backend on Render (free web service, Linux, single process). Frontend on Vercel (static site). Evergreen desktop and mobile browsers.

**Project Type**: Web application (separate frontend and backend in one repository)

**Performance Goals**: No formal targets. Page data appears in under 2 seconds on a warm backend. SC-004 and SC-005 are measured by a person using the app and are not backend performance targets. Cold start of the free Render instance can take a long time on the first request; the UI shows a loading message and the README documents it.

**Constraints**: Backend MUST run as a single worker so all users share one in-memory store. No authentication, database, notifications, comments, email, external calendar, or in-app AI. Claude Code is the only AI agent. Cross-origin calls from the Vercel site to the Render API MUST be allowed via configuration.

**Scale/Scope**: Demonstration scale: tens of meetings, hundreds of tasks, a handful of simultaneous users. Six screens, 7 API operations, 2 stored entity types.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Spec-Driven Development with Spec Kit; Claude Code only | Plan follows an approved, committed spec; no Copilot or other agent | Pass |
| II. Simplicity and minimal implementation | Two small deployables, no database, no auth, no state library, no date library, no real-time layer; only two non-essential runtime dependencies (React Router, dnd-kit) and each is justified in research.md | Pass |
| III. Shared backend data | All meetings and tasks live in the backend; browser keeps only the current name | Pass |
| IV. No authentication, no database | Name is a plain string matched exactly; in-memory dictionaries only | Pass |
| V. Functional correctness and acceptance testing | Test strategy maps rules to automated tests and the 14-step demo to a scripted API test plus a manual two-browser run | Pass |
| VI. Technology selected at planning | Stack chosen here within assignment constraints; spec stayed technology-agnostic | Pass |

**Post-design re-check (after Phase 1)**: Still passing. No violations, so Complexity Tracking is empty.

## Architecture

```text
 Browser A (Sheba)          Browser B (Rahul)
 React + Vite SPA           React + Vite SPA          <- hosted on Vercel (static)
        \                         /
         \   HTTPS, JSON (REST)  /
          v                      v
        FastAPI app (single process)                   <- hosted on Render (web service)
        in-memory store: meetings, tasks (lock-guarded)
```

Key decisions (details and alternatives in [research.md](research.md)):

1. **Frontend fetches fresh data on every page load**; there is no polling or push. This matches the spec ("visible on next load or refresh") and keeps the code small.
2. **"Previous" meetings are decided from the viewer's local date.** The frontend sends today's local date as a `before` parameter; the backend filters and sorts. This implements the approved rule and the "viewer's local date" default.
3. **Month filtering for the calendar is done in the browser** from one list of all meetings, because data volume is tiny.
4. **Validation happens in both places**: the UI shows immediate messages; the backend is the authority and returns uniform error bodies, including the rule that an assignee must be a meeting attendee.
5. **Task status is the only mutable task field**, changed through a single endpoint used by drag and drop. There are no edit or delete endpoints.
6. **Drag and drop uses `@dnd-kit/core`** so it works with mouse, touch, and keyboard (native HTML5 drag and drop does not work on phones).
7. **Routing uses React Router** with a rewrite rule on Vercel so deep links such as `/meetings/<id>` and page refreshes work.

## Project Structure

### Documentation (this feature)

```text
specs/001-meeting-action-tracker/
├── spec.md              # Functional specification (approved)
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output (run, test, and demo guide)
├── contracts/
│   └── openapi.yaml     # Phase 1 output (REST contract)
├── checklists/
│   └── requirements.md  # Spec quality checklist
└── tasks.md             # Phase 2 output (/speckit-tasks, NOT created yet)
```

### Source Code (repository root)

```text
backend/
├── app/
│   ├── __init__.py
│   ├── main.py          # FastAPI app, CORS, error handlers, routes
│   ├── schemas.py       # Pydantic request/response models and validation
│   └── store.py         # In-memory store and business rules (lock-guarded)
├── tests/
│   ├── conftest.py      # Fresh store per test, test client
│   ├── test_store.py    # Unit tests: validation and business rules
│   ├── test_api.py      # Contract tests for each endpoint
│   └── test_demo_flow.py# Scripted 14-step demonstration at API level
├── requirements.txt     # Runtime dependencies (used by Render)
└── requirements-dev.txt # Test dependencies

frontend/
├── src/
│   ├── main.jsx
│   ├── App.jsx          # Routes and layout
│   ├── api/client.js    # fetch wrapper, base URL from environment, error mapping
│   ├── context/UserContext.jsx  # current name (browser storage) and switch
│   ├── pages/
│   │   ├── NameEntryPage.jsx
│   │   ├── CalendarPage.jsx
│   │   ├── MeetingDetailsPage.jsx
│   │   ├── MyTasksPage.jsx
│   │   └── PreviousMeetingsPage.jsx
│   ├── components/
│   │   ├── NavBar.jsx           # Calendar, My Tasks, Previous Meetings only
│   │   ├── MonthGrid.jsx
│   │   ├── CreateMeetingModal.jsx
│   │   ├── AddTaskForm.jsx
│   │   ├── KanbanBoard.jsx      # three columns and draggable cards
│   │   └── StatusMessage.jsx    # loading, slow-start, and error display
│   ├── utils/dates.js           # local-date helpers, month grid maths
│   ├── utils/status.js          # task status values and their display labels
│   ├── test/setup.js            # Vitest setup (jest-dom matchers)
│   └── styles.css
├── tests/                       # Vitest + React Testing Library
├── index.html
├── package.json
├── vite.config.js
└── vercel.json                  # SPA rewrite

render.yaml                      # Render blueprint for the backend service
README.md                        # Setup, run, test, deploy, AI agent used, cold-start and reset notes
docs/                            # Assignment reference material
```

**Structure Decision**: A two-folder web application (`backend/` and `frontend/`) in one repository. Each folder is deployed independently, to Render and Vercel respectively, using its own root directory.

## Testing Strategy

| Level | Tool | What it proves |
|---|---|---|
| Backend unit | pytest | Required-field checks (FR-002, FR-014, FR-021), assignee-must-be-attendee (FR-022), attendee de-duplication (FR-015), default status (FR-023), status change (FR-030), previous-meeting filter and ordering (FR-034, FR-036), no-edit/no-delete (FR-025) |
| Backend API contract | pytest + test client | Each endpoint's status codes, bodies, and error shape match `contracts/openapi.yaml` (hand-written tests, no schema-comparison tool); CORS preflight for POST and PATCH succeeds from the configured origin; unknown ids return 404; exact name matching on `GET /api/tasks` (FR-003, FR-028) |
| Backend demo flow | pytest | The 14-step scenario at API level: two independent clients see shared data; Rahul sees only his task; Completed status is seen by Sheba; the meeting appears in the previous list (SC-001, SC-002, SC-003, SC-007) |
| Frontend component | Vitest + Testing Library | Name entry validation and switch (FR-001..FR-005); create-meeting modal validation and tags (FR-013..FR-017); add-task assignee choices (FR-021, FR-022); navigation has exactly three items (FR-037); Kanban move handler calls the API and rolls back on failure (FR-030..FR-032) |
| Manual acceptance | Two browsers | The full 14-step demo and responsive check at 360 px and 1280 px, first locally and then on the deployed Vercel and Render URLs (SC-001, SC-008) |

Limitation: the real mouse/touch drag gesture is not reliably simulated in jsdom. The move handler
is unit-tested, and the gesture itself is verified in the manual two-browser demo.

## Deployment Configuration

- **Backend on Render**: Blueprint `render.yaml` defines one Python web service with root `backend`, build command `pip install -r requirements.txt`, start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT` (one worker), health check path `/health`, `PYTHON_VERSION` pinned to the full version `3.12.10` (confirm Render accepts it at deploy time), and a `CORS_ORIGINS` environment variable set to the exact Vercel origin (no trailing slash). The backend allows methods `GET, POST, PATCH, OPTIONS` and the `Content-Type` header so browser preflight requests for JSON POST and PATCH succeed.
- **Frontend on Vercel**: Project root `frontend`, framework preset Vite, Node 22.12 or newer (from `engines` in `frontend/package.json`), build `npm run build`, output `dist`, environment variable `VITE_API_BASE_URL` set to the Render URL, and `vercel.json` rewriting all paths to `index.html`.
- **Order of deployment**: (1) deploy backend and note its URL; (2) deploy frontend with that URL; (3) set `CORS_ORIGINS` on the backend to the frontend URL and redeploy; (4) run the demo against the live URLs.
- **README notes** (required deliverable): first request after idle can be slow because of Render cold starts; a backend restart resets all data; Claude Code is the AI coding agent used.
- Deployment itself needs the user's own GitHub, Vercel, and Render accounts and happens at the implementation stage, not now.

## Complexity Tracking

No Constitution Check violations. Nothing to justify.
