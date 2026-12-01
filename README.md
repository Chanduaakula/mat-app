# MAT: Meeting Action Tracker

A small shared meeting and task tracker, built as a demonstration of **Spec-Driven Development**
with [GitHub Spec Kit](https://github.com/github/spec-kit). It is not a production application.

There is no login, password, or role: a person types their name. Meetings and tasks are shared, so
people in different browsers and on different devices see the same data. Each person has a Kanban
board of the tasks assigned to their name and can drag a task between To Do, In Progress, and
Completed.

**AI coding agent used: Claude Code** (only). GitHub Copilot was not used.

## Live application

| | URL |
|---|---|
| Frontend (Vercel) | _not deployed yet: to be added after deployment_ |
| Backend API (Render) | _not deployed yet: to be added after deployment_ |
| Repository | _to be added after the repository is pushed to GitHub_ |

## Things to know before using the live site

- **Render cold starts.** The backend runs on Render's free tier, which puts the service to sleep when idle. The **first request after a quiet period can take up to a minute**. The app shows "Waking up the server..." while it waits.
- **Backend restarts reset all data.** Meetings and tasks are kept only in the backend's memory (there is no database, by design). Restarting or redeploying the backend, or Render putting it to sleep and waking it, **erases every meeting and task**.
- Only your name is stored in your browser. Everything else lives on the backend.

## Screens

1. **Name entry**: a name field, Continue, and a "Not you? Switch" link. The name is required and matched exactly as typed.
2. **Calendar**: a monthly grid with previous and next month and a "+ New Meeting" button.
3. **Create Meeting**: a pop-up with title, date, and attendee tags (title and date are required).
4. **Meeting details**: title, date, attendees, tasks (title, assignee, status), "+ Add Task", and a Back link. A task needs a title and an assignee chosen from the meeting's attendees.
5. **My Tasks**: three columns (To Do, In Progress, Completed) showing only the tasks assigned to your name; drag a card to change its status. The change is saved for everyone.
6. **Previous Meetings**: meetings dated before today (your local date), newest first, with title, date, and task count.

The main navigation has only Calendar, My Tasks, and Previous Meetings.

## Technology

| Part | Choice |
|---|---|
| Frontend | React 19 + Vite (JavaScript), React Router, `@dnd-kit/core` for drag and drop |
| Backend | Python 3.12 + FastAPI (REST with JSON), Uvicorn, Pydantic |
| Storage | In-memory Python data in the backend process (no database) |
| Tests | pytest (backend), Vitest + React Testing Library (frontend) |
| Hosting | Frontend on Vercel, backend on Render |

## Project layout

```text
backend/        FastAPI app (app/), tests (tests/), requirements
frontend/       React + Vite app (src/), tests (tests/), vercel.json
render.yaml     Render blueprint for the backend
specs/          Spec Kit feature folder: spec, plan, research, data model, API contract, tasks
.specify/       Spec Kit project files (constitution, templates, scripts)
.claude/        Spec Kit skills for Claude Code
docs/           Assignment reference notes
```

## Run locally

Prerequisites: Python 3.12, Node.js 22.12 or newer, npm, Git.

**Backend** (http://localhost:8000):

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements-dev.txt
.\.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

On macOS or Linux, use `python3 -m venv .venv`, `.venv/bin/python -m pip install -r requirements-dev.txt`, and `.venv/bin/python -m uvicorn app.main:app --reload --port 8000`.

Check it: http://localhost:8000/health returns `{"status":"ok"}`; interactive API docs are at http://localhost:8000/docs.

**Frontend** (http://localhost:5173):

```bash
cd frontend
npm install
npm run dev
```

The frontend talks to `http://localhost:8000` by default. To point it elsewhere, copy `frontend/.env.example` to `frontend/.env.local` and set `VITE_API_BASE_URL`.

Open http://localhost:5173 in two different browsers (or one normal and one private window) to try the shared behavior.

## Run the tests

```bash
# backend (from backend/, with the virtual environment active or via its python)
pytest

# frontend (from frontend/)
npm test
```

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | frontend, set at build time | URL of the backend, for example `https://mat-backend.onrender.com` |
| `CORS_ORIGINS` | backend | Comma-separated exact origins allowed to call the API, for example `https://mat-app.vercel.app` (no trailing slash). `http://localhost:5173` is always allowed for local development |

## Deploy

Deploy the backend first, then the frontend, then tell the backend about the frontend's address.

1. **Backend on Render.** Push this repository to GitHub, then create a Blueprint from it (Render reads `render.yaml`). It creates one Python web service from the `backend` folder. Note its URL.
2. **Frontend on Vercel.** Import the same repository, set the root directory to `frontend`, set `VITE_API_BASE_URL` to the Render URL, and deploy. `frontend/vercel.json` rewrites all paths to the app so page refreshes and direct links work.
3. **Allow the frontend on the backend.** In the Render dashboard set `CORS_ORIGINS` to the Vercel site's address and redeploy the backend. Without this the browser blocks the API calls.

The backend must stay a single process (one worker, one instance) so all users share the same in-memory data.

## Built with Spec-Driven Development

The work followed the GitHub Spec Kit workflow, and the Git history shows the stages in order:
initialization, constitution, specification, clarification, plan, tasks, analysis fixes, then
implementation phase by phase.

- Constitution: [.specify/memory/constitution.md](.specify/memory/constitution.md)
- Specification: [specs/001-meeting-action-tracker/spec.md](specs/001-meeting-action-tracker/spec.md)
- Technical plan: [plan.md](specs/001-meeting-action-tracker/plan.md), [research.md](specs/001-meeting-action-tracker/research.md), [data-model.md](specs/001-meeting-action-tracker/data-model.md), [API contract](specs/001-meeting-action-tracker/contracts/openapi.yaml), [quickstart.md](specs/001-meeting-action-tracker/quickstart.md)
- Tasks: [tasks.md](specs/001-meeting-action-tracker/tasks.md)
- Verification results: [checklists/verification.md](specs/001-meeting-action-tracker/checklists/verification.md)

## Assumptions and limits

- **Previous Meetings** means meetings whose date is earlier than the viewer's own local calendar date. The assignment does not define this; the rule was approved as an assumption during specification.
- The assignment's `Meeting-Action-Tracker-BRD.docx` and `meeting-action-tracker-mockup.html` were not available. The app is built from the assignment text only and **does not claim to match the mockup's visual design**. See [docs/README.md](docs/README.md).
- Changes made by other people appear the next time a page is loaded or refreshed; there are no live updates.
- Out of scope by design: authentication, user roles, notifications, comments, email or calendar integration, a database, editing or deleting tasks, and AI features inside the app.
