---

description: "Task list for Meeting Action Tracker (MAT) implementation"
---

# Tasks: Meeting Action Tracker (MAT)

**Input**: Design documents from `/specs/001-meeting-action-tracker/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/openapi.yaml](contracts/openapi.yaml), [quickstart.md](quickstart.md)

**Tests**: INCLUDED. The constitution (principle V) requires automated tests for business rules and verification of the demo scenario, and the plan defines the testing strategy.

**Organization**: Eleven phases as requested. Phases 3 to 8 are user-story phases (stories US1 to US5, with US2 split across Phases 4 and 5); US6 (navigation and responsive layout) is verified in Phase 9.

## Format: `- [ ] [ID] [P?] [Story?] Description (file path) - Refs; Done when`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 Name entry, US2 Calendar and meeting creation, US3 Meeting details and tasks, US4 My Tasks, US5 Previous Meetings, US6 Navigation and responsive layout
- **Refs**: Spec requirement IDs (FR-xxx, SC-xxx) and `data-model.md` fields (`Entity.field`) the task implements
- **Done when**: The observable check that closes the task
- Paths are relative to the repository root

## Cross-cutting rules for every task

- **Date-only handling**: Meeting dates are `YYYY-MM-DD` strings end to end. The backend uses a date-only type (never a date-time). The frontend never passes a `YYYY-MM-DD` string to `new Date(string)` (that parses as UTC and can shift the day); it builds local dates from year, month, and day numbers and formats them back from local components. "Today" is the viewer's local calendar date.
- **Exact names**: Names (attendees, assignees, current name) are never trimmed, lower-cased, or normalized; blank or whitespace-only values are rejected.
- **Out-of-scope guard**: No authentication, database, task edit or delete, comments, notifications, or in-app AI (FR-042).
- **Workflow**: Run `/speckit-analyze` before starting T001. Make a Git commit at the end of each phase (suggested messages are given per phase). Claude Code is the only AI agent.

---

## Phase 1: Project Setup and Dependencies

**Purpose**: Create the repository layout and install the approved stack.

- [x] T001 Create the folders `backend/app/`, `backend/tests/`, and an empty `backend/app/__init__.py` per the plan's project structure - Refs: plan.md Project Structure; Done when: the folders exist
- [x] T002 [P] Create `backend/requirements.txt` pinning `fastapi==0.165.0`, `uvicorn==0.55.0`, `pydantic==2.14.4` (versions from research.md; adjust only if install fails and record why) - Refs: research.md sections 2 and 3; Done when: file lists exactly the runtime dependencies
- [x] T003 [P] Create `backend/requirements-dev.txt` containing `-r requirements.txt`, `pytest==9.2.0`, `httpx==0.29.0` - Refs: research.md section 13; Done when: file exists
- [x] T004 Create a virtual environment at `backend/.venv` and install `backend/requirements-dev.txt` - Refs: quickstart.md Run locally; Done when: `pytest --version` and `uvicorn --version` run from the venv
- [x] T005 Scaffold the frontend with the Vite React (JavaScript) template into `frontend/`, then remove demo content (counter, logos, `App.css`) and set the page title to "MAT" in `frontend/index.html` - Refs: research.md section 1; Done when: `npm run dev` serves an empty React page
- [x] T006 Install frontend dependencies in `frontend/package.json`: runtime `react-router-dom`, `@dnd-kit/core`; dev `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`; add script `"test": "vitest run"` and `"engines": {"node": ">=22.12.0"}` (Vitest 5 and jsdom 31 require Node 22.12 or newer) - Refs: research.md sections 7, 8, 13; Done when: `npm install` succeeds and `package-lock.json` is created
- [x] T007 Configure Vitest (jsdom environment, globals, setup file) in `frontend/vite.config.js` and create `frontend/src/test/setup.js` importing `@testing-library/jest-dom` - Refs: plan.md Testing Strategy; Done when: a trivial test in `frontend/tests/` runs under `npm test`
- [x] T008 [P] Update the root `.gitignore` (add `backend/.venv/`, `.pytest_cache/`, `frontend/dist/`, `frontend/.env.local`, `*.log`) and create `frontend/.env.example` (`VITE_API_BASE_URL=http://localhost:8000`) and `backend/.env.example` (`CORS_ORIGINS=http://localhost:5173`) - Refs: constitution (no secrets committed), research.md section 11; Done when: `git status` shows no venv, dist, or env files as untracked

**Checkpoint**: Both toolchains run. Commit: `chore: set up backend and frontend projects`

---

## Phase 2: Foundational Backend and Frontend Infrastructure

**Purpose**: Shared building blocks every story depends on. No story work starts before this phase is done.

### Backend foundation

- [x] T009 [P] Create Pydantic models in `backend/app/schemas.py`: `Status` enum (`todo`, `in_progress`, `completed`), `MeetingCreate`, `MeetingSummary`, `MeetingDetail`, `TaskCreate`, `Task`, `TaskWithMeeting`, `TaskStatusUpdate` (rejects any field other than `status`, per `additionalProperties: false` in the contract), `Error` as in `contracts/openapi.yaml`. Apply constraints from data-model.md: `Meeting.id`, `Meeting.title` (non-blank, stored as typed), `Meeting.date` (date-only type; accept only the `YYYY-MM-DD` form and reject date-time strings), `Meeting.attendees` (non-blank names, exact-match de-duplication), `Task.id`, `Task.meeting_id`, `Task.title`, `Task.assignee`, `Task.status` - Refs: FR-002, FR-003, FR-014, FR-015, FR-018, FR-021, FR-023; Done when: models import and reject blank text and date-time input in a quick check
- [x] T010 [P] Create the in-memory store skeleton in `backend/app/store.py`: a `Store` class holding the meetings and tasks dictionaries, one `threading.Lock`, a `created_seq` counter (`Meeting.created_seq`, `Task.created_seq` in data-model.md), domain errors `NotFoundError` and `RuleError(field, message)`, and a `reset()` method for tests; export one shared instance - Refs: research.md section 3, FR-038, FR-039; Done when: store can be imported and reset
- [x] T011 Create the FastAPI app in `backend/app/main.py`: app instance, CORS middleware reading `CORS_ORIGINS` (comma-separated, exact origins) plus `http://localhost:5173`, allowing methods `GET, POST, PATCH, OPTIONS` and the `Content-Type` header (the default allows only GET, which would block JSON POST and PATCH from the Vercel site), exception handlers converting `NotFoundError` to 404, `RuleError` and request validation errors to 422, all in the `{detail, field}` shape, and `GET /health` returning `{"status":"ok"}` (depends on T009, T010) - Refs: research.md sections 11 and 12, contracts/openapi.yaml `/health` and `Error`; Done when: `uvicorn app.main:app` starts and `/health` returns ok
- [x] T012 Create `backend/tests/conftest.py` with a fixture that resets the shared store before each test and provides a test client (depends on T011) - Refs: plan.md Testing Strategy; Done when: a test can use the client fixture
- [x] T013 [P] Write foundation tests in `backend/tests/test_api.py`: health returns ok, CORS allows `http://localhost:5173` and a CORS preflight (`OPTIONS` with `Access-Control-Request-Method` `POST` and `PATCH`, header `Content-Type`) from an allowed origin succeeds while an unlisted origin gets no allow-origin header, validation failure returns 422 with `detail` and `field`, unknown route returns 404 (depends on T012) - Refs: contracts/openapi.yaml; Done when: `pytest` passes

### Frontend foundation

- [x] T014 [P] Create date-only helpers in `frontend/src/utils/dates.js`: `parseISODate` (builds a local Date from year, month, day numbers; never `new Date(string)`), `formatISODate` (from local components), `todayLocalISO`, `buildMonthGrid(year, month)` (weeks with leading and trailing days), `monthLabel`, `shiftMonth`, and `compareISO` (string comparison) - Refs: cross-cutting date rule, research.md section 6, FR-007, FR-008; Done when: helpers exported and used by later tasks
- [x] T015 [P] Write `frontend/tests/dates.test.js` (written against the T014 helper names, and run after T014 exists): round-trip `2026-09-10` to a Date and back is unchanged in each of the time zones `UTC`, `America/Los_Angeles`, `Pacific/Auckland`, and `Asia/Kolkata` (set `process.env.TZ` inside the test), month grid has correct weekday offsets for September 2026, `shiftMonth` handles year change, `todayLocalISO` uses local components - Refs: cross-cutting date rule; Done when: `npm test` passes in all four time zones
- [x] T016 [P] Create the fetch wrapper in `frontend/src/api/client.js`: base URL from `import.meta.env.VITE_API_BASE_URL` (a trailing slash is removed), query strings built only with `URLSearchParams` so names with spaces or symbols are encoded exactly, JSON requests, returns data or throws an error carrying the backend's `detail` and `field`, network failures become a readable "cannot reach server" error - Refs: research.md sections 10 and 11, FR-040; Done when: exports a `request` function plus named helpers added by later tasks
- [x] T017 [P] Create `frontend/src/components/StatusMessage.jsx` showing loading, an extra "waking up the server, this can take up to a minute" line after about 3 seconds, and an error message with a Retry button - Refs: FR-040, research.md section 10; Done when: component renders the three states from props
- [x] T018 [P] Create `frontend/src/components/NavBar.jsx` with exactly three links, Calendar (`/calendar`), My Tasks (`/my-tasks`), Previous Meetings (`/previous`), and a slot for the user name area - Refs: FR-037; Done when: renders three links and nothing else in the main navigation
- [x] T019 [P] Create `frontend/src/styles.css` with a simple responsive base: mobile-first layout, readable form labels and error styles, modal overlay, Kanban column layout that stacks on narrow screens, no horizontal page scroll at 360 px - Refs: FR-041, SC-008; Done when: imported by `main.jsx`
- [x] T020 Create the app shell in `frontend/src/main.jsx` and `frontend/src/App.jsx`: router, layout with `NavBar` and a content area, and a catch-all "page not found" route (depends on T017, T018, T019) - Refs: research.md section 8; Done when: app renders the shell

**Checkpoint**: `pytest` and `npm test` pass; backend serves `/health`; frontend shell renders. Commit: `feat: add backend and frontend foundations`

---

## Phase 3: Name Entry and User Switching (User Story 1, Priority P1) - MVP start

**Goal**: A person enters a name to continue and can switch it.

**Independent Test**: With no name set, open the app, enter `Sheba`, press Continue and see the calendar route with the name shown; use "Not you? Switch" to return to Name Entry.

### Tests for User Story 1

- [x] T021 [P] [US1] Write `frontend/tests/UserContext.test.jsx`: name is saved as typed (case and inner spaces kept), survives re-render, clearing removes it, a storage failure does not crash the app, and after saving a name the only key in browser storage is the name key (no meeting or task data) - Refs: FR-003, FR-038; Done when: test fails before T023 and passes after
- [x] T022 [P] [US1] Write `frontend/tests/NameEntryPage.test.jsx`: empty and whitespace-only names show a required message and stay on the page; `Sheba` plus Continue navigates to `/calendar`; "Not you? Switch" returns to Name Entry and clears the name; `rahul` is stored as `rahul` - Refs: FR-001 to FR-005; Done when: tests fail before T024 and pass after

### Implementation for User Story 1

- [x] T023 [US1] Create `frontend/src/context/UserContext.jsx` holding the current name in `localStorage` under one key (wrapped in try/catch), with `setName` and `clearName`, and wrap the app in it (depends on T020) - Refs: FR-003, FR-006, FR-038, research.md section 9; Done when: T021 passes
- [x] T024 [US1] Create `frontend/src/pages/NameEntryPage.jsx` with a labelled name field, a Continue button, a visible required-name error, and navigation to `/calendar` (depends on T023) - Refs: FR-001, FR-002, FR-004; Done when: T022 name and Continue cases pass
- [x] T025 [US1] Add a route guard in `frontend/src/App.jsx` redirecting every route except `/` to Name Entry when no name is set, and redirecting `/` to `/calendar` when a name exists - Refs: FR-001; Done when: opening `/my-tasks` with no name lands on Name Entry
- [x] T026 [US1] Show the current name and the "Not you? Switch" link in `frontend/src/components/NavBar.jsx`; the link clears the name and returns to Name Entry (depends on T023) - Refs: FR-004, FR-005; Done when: T022 switch case passes

**Checkpoint**: Story 1 works alone. Commit: `feat: add name entry and user switching`

---

## Phase 4: Shared Calendar (User Story 2, Priority P1)

**Goal**: A monthly calendar showing every user's meetings on their dates, with month navigation and a "+ New Meeting" button.

**Independent Test**: With a meeting stored for 10 September 2026, open the calendar in a second browser, go to September 2026, and see the meeting on the 10th.

### Tests for User Story 2 (calendar)

- [x] T027 [P] [US2] Write calendar API tests in `backend/tests/test_api.py`: `GET /api/meetings` returns all meetings ordered by date ascending then creation order, includes `task_count`, returns an empty list when none exist, and two separate clients see the same meetings - Refs: FR-009, FR-012, contracts/openapi.yaml `listMeetings`; Done when: tests fail before T029 and pass after
- [x] T028 [P] [US2] Write `frontend/tests/MonthGrid.test.jsx`: September 2026 grid shows a meeting title only on the 10th, several meetings on one day all appear, previous and next month controls change the displayed month, and a meeting entry links to `/meetings/<id>` - Refs: FR-007 to FR-009, FR-011; Done when: fails before T031 and passes after

### Implementation for User Story 2 (calendar)

- [x] T029 [US2] Implement `create_meeting` (stores `Meeting.id`, `Meeting.title`, `Meeting.date`, `Meeting.attendees`, `Meeting.created_seq`; validation is completed in T034) and `list_meetings` (no filter yet; ordering per data-model.md Orderings; includes derived `task_count`) in `backend/app/store.py` - Refs: data-model.md Meeting, FR-009; Done when: store tests can seed and list meetings
- [x] T030 [US2] Add `GET /api/meetings` (without the `before` filter) to `backend/app/main.py` using `list_meetings` (depends on T029) - Refs: contracts/openapi.yaml `listMeetings`; Done when: T027 passes
- [x] T031 [P] [US2] Create `frontend/src/components/MonthGrid.jsx` rendering the weekday header, day cells from `buildMonthGrid`, and meeting entries grouped by their `YYYY-MM-DD` date string (no Date parsing of meeting dates) - Refs: FR-007, FR-009, FR-011; Done when: T028 passes
- [x] T032 [US2] Add `listMeetings` to `frontend/src/api/client.js` and create `frontend/src/pages/CalendarPage.jsx` with month state starting at the current local month, previous and next buttons, a "+ New Meeting" button (opens the modal in Phase 5), loading and error states, and the `/calendar` route in `App.jsx` (depends on T030, T031) - Refs: FR-007, FR-008, FR-010, FR-040; Done when: the calendar shows meetings seeded in the backend

**Checkpoint**: Calendar works with seeded data. Commit: `feat: add shared calendar`

---

## Phase 5: Meeting Creation (User Story 2, Priority P1)

**Goal**: A pop-up to create a meeting with title, date, and attendee tags.

**Independent Test**: Create `Project Discussion` on 10 September 2026 with attendees Sheba, Rahul, John; it appears on that date, also for a second browser; missing title or date is rejected.

### Tests for meeting creation

- [x] T033 [P] [US2] Write creation API tests in `backend/tests/test_api.py`: `POST /api/meetings` returns 201 and a `MeetingDetail`; missing or whitespace-only title returns 422 with `field` = `title`; missing date, invalid date such as `2026-02-30`, and a date-time string return 422 with `field` = `date`; past, present, and future dates are accepted; attendees may be empty; blank attendee names are rejected; duplicate attendee names collapse to one; names keep their exact case and spacing - Refs: FR-014, FR-015, FR-018, data-model.md `Meeting.title`, `Meeting.date`, `Meeting.attendees`; Done when: tests fail before T034 and pass after
- [x] T034 [P] [US2] Write `frontend/tests/CreateMeetingModal.test.jsx`: required title and date errors keep the modal open and send nothing; adding `Sheba`, `Rahul`, `John` creates three tags; an empty attendee entry adds nothing; a duplicate is ignored; a tag can be removed; Cancel closes without a request; Create sends title, `YYYY-MM-DD` date string, and attendees exactly as typed - Refs: FR-013 to FR-017; Done when: fails before T036 and passes after

### Implementation for meeting creation

- [x] T035 [US2] Complete validation in `backend/app/schemas.py` and `backend/app/store.py` for `Meeting.title`, `Meeting.date`, and `Meeting.attendees` per data-model.md, and add `POST /api/meetings` returning 201 in `backend/app/main.py` (depends on T029) - Refs: FR-014, FR-015, FR-016, FR-018, contracts/openapi.yaml `createMeeting`; Done when: T033 passes
- [x] T036 [US2] Create `frontend/src/components/CreateMeetingModal.jsx`: labelled title field, date input (value handled as a `YYYY-MM-DD` string, never converted through `Date`), attendee name input with an Add action that creates removable tags, Create and Cancel buttons, field-level error messages, Escape closes, focus moves into the dialog (depends on T016, T019) - Refs: FR-013 to FR-017, FR-041; Done when: T034 passes
- [x] T037 [US2] Add `createMeeting` to `frontend/src/api/client.js` and wire the modal into `CalendarPage.jsx`: on success close the modal and reload meetings so the new meeting appears on its date; show server errors in the modal (depends on T032, T035, T036) - Refs: FR-016, FR-012; Done when: creating a meeting in the running app shows it on the calendar and in a second browser after refresh

**Checkpoint**: Stories US1 and US2 work end to end. Commit: `feat: add meeting creation`

---

## Phase 6: Meeting Details and Task Assignment (User Story 3, Priority P1)

**Goal**: Open a meeting, see its details and tasks, add tasks assigned to attendees.

**Independent Test**: Open `Project Discussion`, add `Prepare presentation` for Rahul; it appears as To Do with assignee Rahul; a non-attendee assignee is impossible.

### Tests for User Story 3

- [x] T038 [P] [US3] Write backend tests in `backend/tests/test_api.py` and `backend/tests/test_store.py`: `GET /api/meetings/{id}` returns title, date, attendees, tasks in creation order; unknown id returns 404; `POST /api/meetings/{id}/tasks` returns 201 with status `todo`; blank title returns 422 `field` = `title`; missing assignee returns 422 `field` = `assignee`; assignee not in attendees (including a different letter case) returns 422; meeting with no attendees returns 422 explaining an attendee is needed; unknown meeting returns 404; any caller can add tasks (no identity involved); two threads adding tasks to one meeting at the same time both succeed and the task count is correct; no PUT, PATCH on meetings, or DELETE endpoints exist (405 or 404) - Refs: FR-019, FR-021 to FR-026, data-model.md `Task.title`, `Task.assignee`, `Task.status`; Done when: tests fail before T040 and pass after
- [x] T039 [P] [US3] Write `frontend/tests/MeetingDetailsPage.test.jsx` and `frontend/tests/AddTaskForm.test.jsx`: details show title, date (formatted from the `YYYY-MM-DD` string without time-zone shift), attendees, task list with title, assignee, status; empty state when no tasks; Back link goes to `/calendar`; assignee choices equal the attendees; missing title or assignee shows an error; no edit or delete controls; not-found meeting shows a message with a way back - Refs: FR-019 to FR-026; Done when: fails before T041 and passes after

### Implementation for User Story 3

- [x] T040 [US3] Implement `get_meeting` and `create_task` in `backend/app/store.py` (new task gets `Task.id`, `Task.meeting_id`, `Task.title`, `Task.assignee` that must exactly equal an element of `Meeting.attendees`, `Task.status` = `todo`, `Task.created_seq`) and add `GET /api/meetings/{meetingId}` and `POST /api/meetings/{meetingId}/tasks` to `backend/app/main.py` (depends on T035) - Refs: FR-021 to FR-024, FR-026, contracts/openapi.yaml `getMeeting`, `createTask`; Done when: T038 passes
- [x] T041 [P] [US3] Create `frontend/src/components/AddTaskForm.jsx` with a labelled title field, an assignee select limited to the meeting's attendees, inline errors, a message when the meeting has no attendees, and submit/cancel - Refs: FR-021, FR-022, FR-026; Done when: `AddTaskForm` part of T039 passes
- [x] T042 [US3] Add `getMeeting` and `createTask` to `frontend/src/api/client.js`; create `frontend/src/pages/MeetingDetailsPage.jsx` (title, date shown via `parseISODate`/formatting helper, attendees, task list, "+ Add Task" button toggling the form, Back link, loading, error, not-found and empty states) and the `/meetings/:id` route in `App.jsx` (depends on T040, T041) - Refs: FR-019, FR-020, FR-024, FR-025; Done when: T039 passes and a task can be added in the running app

**Checkpoint**: Stories US1 to US3 work. Commit: `feat: add meeting details and task assignment`

---

## Phase 7: My Tasks Kanban Board and Drag-and-Drop (User Story 4, Priority P1)

**Goal**: A personal three-column board with drag-and-drop status changes saved for everyone.

**Independent Test**: As `Rahul`, drag `Prepare presentation` To Do to In Progress to Completed; Sheba then sees Completed on the meeting page.

### Tests for User Story 4

- [x] T043 [P] [US4] Write backend tests in `backend/tests/test_api.py` and `backend/tests/test_store.py`: `GET /api/tasks?assignee=Rahul` returns only Rahul's tasks across meetings with `meeting_title` and `meeting_date`, in creation order; `rahul` does not match `Rahul`; a name containing a space, `+`, and `&` (sent URL-encoded) matches exactly; unknown name returns an empty list; missing or blank `assignee` returns 422; `PATCH /api/tasks/{id}` moves between any two statuses, including backward and `todo` to `completed`; same status returns 200 unchanged; invalid status returns 422 `field` = `status`; unknown task returns 404; no other field can change (a body with any field other than `status` returns 422); concurrent updates from several threads do not lose data - Refs: FR-003, FR-027 to FR-031, data-model.md `Task.assignee`, `Task.status`; Done when: tests fail before T045 and pass after
- [x] T044 [P] [US4] Write `frontend/tests/KanbanBoard.test.jsx` and `frontend/tests/MyTasksPage.test.jsx`: three columns named To Do, In Progress, Completed; tasks appear in the column of their status; only the tasks returned for the current name are shown; the move handler optimistically moves a card and calls `PATCH` once; a same-column drop makes no request; a failed request returns the card to its original column and shows an error; empty state when no tasks (the real pointer drag gesture is covered by manual acceptance) - Refs: FR-027 to FR-033; Done when: fails before T046 and passes after

### Implementation for User Story 4

- [x] T045 [US4] Implement `list_tasks_by_assignee` (exact string equality on `Task.assignee`, joined with meeting title and date) and `update_task_status` (only `Task.status` changes; no-op when equal) in `backend/app/store.py`, and add `GET /api/tasks` and `PATCH /api/tasks/{taskId}` to `backend/app/main.py`, all under the store lock (depends on T040) - Refs: FR-028, FR-030, FR-031, contracts/openapi.yaml `listTasksByAssignee`, `updateTaskStatus`; Done when: T043 passes
- [x] T046 [US4] Create `frontend/src/components/KanbanBoard.jsx` using `@dnd-kit/core` (`DndContext`, droppable columns, draggable cards, pointer, touch, and keyboard sensors) with an `onMove(taskId, newStatus)` prop, and cards showing task title and meeting title; use the status-to-label mapping (`todo` is To Do, `in_progress` is In Progress, `completed` is Completed) defined once in `frontend/src/utils/status.js` (created in Phase 6 because Meeting Details also shows status labels) for column names - Refs: FR-027, FR-029, FR-030, research.md section 7; Done when: board renders and the KanbanBoard tests pass
- [x] T047 [US4] Add `listTasksByAssignee` and `updateTaskStatus` to `frontend/src/api/client.js`; create `frontend/src/pages/MyTasksPage.jsx` loading tasks for the current name, performing the optimistic move with rollback and error message, and handling loading, error, and empty states; add the `/my-tasks` route to `App.jsx` (depends on T045, T046) - Refs: FR-028, FR-031 to FR-033; Done when: T044 passes and a card can be dragged with the mouse in the running app, and the new status shows after a page refresh

**Checkpoint**: The core flow of the demo works. Commit: `feat: add My Tasks Kanban board with drag and drop`

---

## Phase 8: Previous Meetings (User Story 5, Priority P2)

**Goal**: List meetings dated before the viewer's local today, most recent first, with title, date, and total task count.

**Independent Test**: With `Project Discussion` (10 September 2026, three tasks) stored, open Previous Meetings and see it with a task count of 3; select it to open its details.

### Tests for User Story 5

- [ ] T048 [P] [US5] Write backend tests in `backend/tests/test_api.py`: `GET /api/meetings?before=2026-12-01` returns only meetings dated strictly earlier, sorted by date descending (ties newest created first) with total `task_count`; a meeting dated exactly `before` or later is excluded; results do not depend on any user name; invalid `before` returns 422; past meetings still appear in the unfiltered calendar list; tasks can be added to and moved in a past meeting - Refs: FR-034, FR-036, FR-043, FR-044, contracts/openapi.yaml `listMeetings`; Done when: tests fail before T050 and pass after
- [ ] T049 [P] [US5] Write `frontend/tests/PreviousMeetingsPage.test.jsx`: the page requests meetings with `before` equal to `todayLocalISO()`; rows show title, date, task count; order is as returned; selecting a row navigates to `/meetings/<id>`; empty state; a mocked clock near local midnight and in a time zone ahead of UTC still produces the viewer's local date - Refs: FR-034 to FR-036, cross-cutting date rule; Done when: fails before T051 and passes after

### Implementation for User Story 5

- [ ] T050 [US5] Add the `before` filter to `list_meetings` and `GET /api/meetings` (date-only comparison, ordering per data-model.md Orderings, `before` parsed with the same date-only rule as `Meeting.date`) - Refs: FR-034, FR-036, research.md section 5; Done when: T048 passes
- [ ] T051 [US5] Add `listPreviousMeetings(beforeISO)` to `frontend/src/api/client.js`; create `frontend/src/pages/PreviousMeetingsPage.jsx` (it calls `listPreviousMeetings(todayLocalISO())` using the helper from `frontend/src/utils/dates.js`) and the `/previous` route in `App.jsx` (depends on T050) - Refs: FR-034 to FR-036; Done when: T049 passes and the page works in the running app

**Checkpoint**: All five user stories work. Commit: `feat: add previous meetings`

---

## Phase 9: Integration and Acceptance Testing

**Purpose**: Prove the whole system and the demo scenario, including navigation and responsive behavior (User Story 6).

- [ ] T052 [P] Write `backend/tests/test_demo_flow.py` scripting the 14-step demo at API level with two independent clients (Sheba creates `Project Discussion` on 2026-09-10 with Sheba, Rahul, John and three tasks; Rahul's client lists only his task and moves it to `in_progress` then `completed`; Sheba's client sees `completed`; `before=2026-12-01` lists the meeting with `task_count` 3) - Refs: SC-001, SC-002, SC-003, SC-007; Done when: passes
- [ ] T053 [P] [US6] Write `frontend/tests/NavBar.test.jsx`: the main navigation contains exactly Calendar, My Tasks, Previous Meetings, in every authenticated route, and no other main-nav items - Refs: FR-037; Done when: passes
- [ ] T054 [P] Create the results file `specs/001-meeting-action-tracker/checklists/verification.md` with empty sections: automated test results, local two-browser demo, live two-browser demo, and requirements traceability (filled in by T055, T057, T064, T067, T068); no schema-comparison tool or extra dependency is added, because the hand-written API tests already check the contract - Refs: SC-009, plan.md Testing Strategy; Done when: the file exists with those four sections
- [ ] T055 Run both full suites (`pytest` in `backend/`, `npm test` in `frontend/`) and fix any failures; record results in the commit message and in `specs/001-meeting-action-tracker/checklists/verification.md` - Refs: constitution principle V; Done when: both suites are green
- [ ] T056 [US6] Review `frontend/src/styles.css` and every page at 360 px and 1280 px widths in a browser (all six screens including the modal and the Kanban board); fix any horizontal scroll, clipped controls, or unreachable actions - Refs: FR-041, SC-008; Done when: every screen is usable at both widths and noted in the quickstart checklist
- [ ] T057 Run the full 14-step manual demonstration from `specs/001-meeting-action-tracker/quickstart.md` locally with two different browsers (including real mouse drag of the card and a touch or keyboard check); also verify the edge cases listed there (blank inputs, case-different names, backend restart resets data) and, in the browser developer tools, that only the name key is kept in browser storage; record the outcome in `specs/001-meeting-action-tracker/checklists/verification.md` - Refs: SC-001 to SC-008 (explicitly time SC-004 name-to-calendar under 15 s and SC-005 meeting plus three tasks under 3 min, and confirm SC-006 blank-input rejections); Done when: every step passes; any failure is fixed and the run repeated
- [ ] T058 Verify date handling end to end: create a meeting for a date near a month boundary (for example 2026-09-30 and 2026-10-01) with the operating system or browser set to a time zone far from UTC (for example Pacific/Auckland and America/Los_Angeles) and confirm it displays on the same date on the calendar, in details, and in Previous Meetings - Refs: cross-cutting date rule, FR-009, FR-034; Done when: no off-by-one-day display in any tested time zone

**Checkpoint**: Local acceptance passes. Commit: `test: add integration and acceptance tests`

---

## Phase 10: Deployment Preparation

**Purpose**: Make both services deployable. Actual deployment needs the user's own accounts and is flagged accordingly.

- [ ] T059 [P] Create `render.yaml` at the repository root defining one Python web service: `rootDir: backend`, build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT` (one worker), health check `/health`, `PYTHON_VERSION` `3.12.10` (full version; Render acceptance is confirmed in T063), free plan, `CORS_ORIGINS` as an environment variable set manually (not synced from the repository) - Refs: plan.md Deployment Configuration, research.md section 14; Done when: file is valid and matches the plan
- [ ] T060 [P] Create `frontend/vercel.json` with a rewrite sending all paths to `/index.html` so deep links and refreshes work - Refs: research.md section 8; Done when: file exists
- [ ] T061 Run `npm run build` in `frontend/` with `VITE_API_BASE_URL` set to a sample URL and serve `dist/` with `npm run preview` to confirm the production bundle talks to the local backend and deep links work - Refs: plan.md Deployment Configuration; Done when: production build works against the local backend
- [ ] T062 Start the backend exactly as Render will (`uvicorn app.main:app --host 0.0.0.0 --port 8000` from `backend/`) with `CORS_ORIGINS` set to a non-default origin and confirm that a preflight (`OPTIONS`) and real `POST` and `PATCH` requests with a JSON body from that origin succeed and that an unlisted origin is not allowed - Refs: research.md section 11; Done when: CORS behaves as configured
- [ ] T063 (requires the user's accounts) Push the repository to GitHub, create the Render service from `render.yaml`, record the backend URL, deploy the Vercel project with root `frontend` and `VITE_API_BASE_URL` set to the backend URL (confirm the build uses Node 22.12 or newer, taken from `engines` in `frontend/package.json`, and that Render accepts `PYTHON_VERSION` `3.12.10`), then set `CORS_ORIGINS` on Render to the Vercel URL and redeploy - Refs: quickstart.md Deploy, deliverables (live URLs); Done when: both URLs load and the frontend reaches the backend
- [ ] T064 Run the 14-step demonstration against the live Vercel URL from two browsers, noting the cold-start delay on the first request, opening a meeting URL (`/meetings/<id>`) directly and refreshing it to prove the Vercel rewrite works, and confirming a backend restart or redeploy resets data; record the date and outcome in `specs/001-meeting-action-tracker/checklists/verification.md` - Refs: SC-001, plan.md, README requirements; Done when: every step passes on the deployed services

**Checkpoint**: Both deployments work together. Commit: `chore: add deployment configuration`

---

## Phase 11: Documentation and Final Verification

**Purpose**: Finish the required deliverables and verify everything before the single submission.

- [ ] T065 Write `README.md` at the repository root: project summary, stack, folder layout, local setup and run commands for backend and frontend, how to run tests, environment variables, deployment steps, the live Vercel and Render URLs (filled in after T063), "AI coding agent used: Claude Code", the Spec Kit workflow summary with links to `.specify/` and `specs/`, the Render cold-start note, and the note that backend restarts reset in-memory data - Refs: constitution Quality and Workflow Constraints, deliverables section 9; Done when: a new reader can run the app from the README alone
- [ ] T066 [P] Update `docs/README.md` if the BRD or mockup have since been obtained, otherwise confirm the limitation note is still accurate - Refs: spec.md Reference Material Limitations; Done when: note is accurate
- [ ] T067 [P] Fill in the requirements traceability table in `specs/001-meeting-action-tracker/checklists/verification.md` (created in T054) mapping each FR-001 to FR-044 and SC-001 to SC-009 to the test or manual check that proves it, marking any gap honestly - Refs: SC-009; Done when: every requirement has an entry and no gap is hidden
- [ ] T068 Final verification: run both test suites, repeat the quickstart demo on the live services, check that `.specify/`, `specs/`, constitution, spec, plan, tasks, and the README exist, that the Git history shows the SDD stages in order, that no secrets or `.env` files are committed, and that the working tree is clean - Refs: grading criteria (Spec Kit artifacts, working app, both services together); Done when: all checks pass and results are written into `verification.md`
- [ ] T069 Confirm that the repository link and both live URLs are written in `README.md`, make the final commit `docs: finalize README and verification`, and ask the user to confirm readiness before the single submission - Refs: deliverables; Done when: the user confirms readiness to submit

**Checkpoint**: Ready for submission. Commit: `docs: finalize README and verification`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 Setup**: none
- **Phase 2 Foundational**: depends on Phase 1; blocks all story phases
- **Phase 3 US1**: depends on Phase 2
- **Phase 4 US2 calendar**: depends on Phase 2 and on US1 (the name guard); can build backend parts in parallel with US1
- **Phase 5 US2 creation**: depends on Phase 4
- **Phase 6 US3**: depends on Phase 5 (needs meetings to open)
- **Phase 7 US4**: depends on Phase 6 (needs tasks); needs the name from US1
- **Phase 8 US5**: depends on Phase 4 (list) and Phase 6 (details link); done after Phase 7 by default (parallel only on a separate branch, because both phases edit `store.py`, `main.py`, `client.js`, and `App.jsx`)
- **Phase 9 Integration**: depends on Phases 3 to 8
- **Phase 10 Deployment preparation**: depends on Phase 9
- **Phase 11 Documentation and final verification**: depends on Phase 10

### Within each phase

- Tests are written first and must fail before the implementation task they cover
- Store before endpoints; endpoints before the frontend client; client before pages
- Tasks marked [P] touch different files and can run together

### Parallel opportunities

- Phase 1: T002, T003, T008
- Phase 2: T009 and T010 together; T014 to T019 together (after T013 where noted)
- Within a story phase: the backend test task and the frontend test task are [P]
- Phases 7 and 8 are sequential by default (7, then 8); doing them in parallel needs separate branches because they edit the same files

### Parallel example: Phase 7

```text
Task: "T043 Write backend tests for GET /api/tasks and PATCH /api/tasks/{id} in backend/tests/"
Task: "T044 Write KanbanBoard and MyTasksPage tests in frontend/tests/"
```

---

## Implementation Strategy

### MVP first

1. Phases 1 and 2.
2. Phase 3 (US1) then Phases 4 and 5 (US2): a name, a shared calendar, and meeting creation, which is enough to demonstrate shared data.
3. Phase 6 (US3) and Phase 7 (US4): tasks and the Kanban board complete the core demonstration.
4. Phase 8 (US5) completes the six screens.
5. Stop and validate after each phase checkpoint, and commit.

### Incremental delivery

Each phase ends in a working, testable state and a Git commit, so the history shows the workflow. Deployment (Phase 10) is done only once the local demonstration passes.

---

## Notes

- Tests marked as failing first should actually be run to confirm they fail before the implementation task.
- Do not add task editing or deletion, authentication, a database, or other out-of-scope features.
- The pointer-drag gesture cannot be fully simulated in jsdom; it is verified manually in T057 and T064.
- The "Previous Meetings" step of the demo passes only when run after 10 September 2026.
