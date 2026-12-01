# Quickstart: Run, Test, and Demonstrate MAT

This guide describes how the finished application will be run and validated. The code does not
exist yet; commands here become runnable once implementation is complete. It deliberately contains
no implementation code. See [plan.md](plan.md), [data-model.md](data-model.md), and
[contracts/openapi.yaml](contracts/openapi.yaml) for design details.

## Prerequisites

- Python 3.12, Node.js 22.12 or newer, npm, Git.
- For deployment: a GitHub repository containing this project, a Vercel account, and a Render account.

## Run locally

1. Backend (port 8000):
   - `cd backend`
   - create a virtual environment and install `requirements.txt` (and `requirements-dev.txt` for tests)
   - `uvicorn app.main:app --reload --port 8000`
   - check: `http://localhost:8000/health` returns `{"status":"ok"}`; interactive docs at `/docs`
2. Frontend (port 5173):
   - `cd frontend`
   - `npm install`
   - set `VITE_API_BASE_URL=http://localhost:8000` (in `frontend/.env.local`)
   - `npm run dev`, then open `http://localhost:5173`

Backend environment: `CORS_ORIGINS` (comma-separated allowed frontend origins; `http://localhost:5173`
is always allowed).

## Run the automated tests

- Backend: from `backend/`, run `pytest`. Expect all tests to pass, including the scripted demo flow.
- Frontend: from `frontend/`, run `npm test`. Expect all tests to pass.

## Validation scenario: the 14-step demonstration (SC-001)

Use two different browsers (or one normal and one private window; for the cross-device claim, also
a phone on the same network or the deployed site).

| Step | Action | Expected |
|---|---|---|
| 1 | Open the app in both browsers | Name Entry screen in each |
| 2 | Browser 1: enter `Sheba`, Continue | Calendar opens; name shown |
| 3 | Browser 1: **+ New Meeting**, title `Project Discussion`, date 10 September 2026 | Pop-up accepts input |
| 4 | Add attendee tags `Sheba`, `Rahul`, `John`, press Create | Pop-up closes; meeting on 10 Sep 2026 (navigate to September 2026) |
| 5 | Open the meeting; add `Prepare presentation` to Rahul, `Design document` to Sheba, `Review presentation` to John | Three tasks listed, each **To Do**; assignee choices are only the three attendees |
| 6 | Browser 2: enter `Rahul` | Calendar opens |
| 7 | Browser 2: go to September 2026 | The shared meeting is visible |
| 8 | Browser 2: My Tasks | Only `Prepare presentation` appears, in To Do |
| 9 | Drag it To Do to In Progress | Card moves and stays after a refresh |
| 10 | Drag it In Progress to Completed | Card moves and stays after a refresh |
| 11 | Return to browser 1 | Still signed in as Sheba |
| 12 | Open the meeting (refresh if already open) | Meeting details load |
| 13 | Check the task list | `Prepare presentation` shows **Completed** |
| 14 | Open Previous Meetings | `Project Discussion`, 10 Sep 2026, 3 tasks, is listed (applies when run after 10 Sep 2026) |

Additional quick checks (from the spec):

- Empty name, empty meeting title or date, empty task title or missing assignee: each shows a message and creates nothing.
- Names differ by case: `rahul` sees no tasks assigned to `Rahul`.
- Main navigation shows only Calendar, My Tasks, Previous Meetings.
- Resize to 360 px and 1280 px wide: every screen remains usable.
- Restart the backend: all meetings and tasks are gone (expected).

## Deploy (done at implementation stage)

1. Push the repository to GitHub.
2. Render: create a Blueprint from the repository (`render.yaml`); note the service URL.
3. Vercel: import the repository, set root directory `frontend`, set `VITE_API_BASE_URL` to the Render URL; deploy.
4. Render: set `CORS_ORIGINS` to the Vercel URL and redeploy.
5. Repeat the 14-step demonstration against the live Vercel URL from two browsers. Expect the first request after idle to be slow (cold start).

## Expected outcomes checklist

- [ ] Backend and frontend tests pass.
- [ ] 14-step demonstration passes locally.
- [ ] 14-step demonstration passes on the deployed services.
- [ ] README documents setup, the AI agent used, cold starts, and data reset on restart.
