"""MAT API: FastAPI app, CORS, uniform error bodies, and routes."""

import os

from fastapi import FastAPI, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .schemas import (
    MeetingCreate,
    MeetingDetail,
    MeetingSummary,
    Task,
    TaskCreate,
    TaskStatusUpdate,
    TaskWithMeeting,
    parse_iso_date,
)
from .store import MeetingRecord, NotFoundError, RuleError, TaskRecord, store

LOCAL_ORIGIN = "http://localhost:5173"


def allowed_origins() -> list[str]:
    configured = [o.strip().rstrip("/") for o in os.getenv("CORS_ORIGINS", "").split(",")]
    origins = [o for o in configured if o]
    if LOCAL_ORIGIN not in origins:
        origins.append(LOCAL_ORIGIN)
    return origins


app = FastAPI(title="MAT API", version="1.0.0")

# JSON POST/PATCH from another origin (Vercel -> Render) triggers a browser preflight
# (OPTIONS); the middleware only allows GET unless methods and headers are listed.
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins(),
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Content-Type"],
)

_LABELS = {
    "title": "Title",
    "date": "Date",
    "attendees": "Attendees",
    "assignee": "Assignee",
    "status": "Status",
    "before": "Date",
}


def _error(status_code: int, detail: str, field: str | None = None) -> JSONResponse:
    return JSONResponse(status_code=status_code, content={"detail": detail, "field": field})


@app.exception_handler(NotFoundError)
async def _not_found(_: Request, exc: NotFoundError) -> JSONResponse:
    return _error(404, str(exc))


@app.exception_handler(RuleError)
async def _rule_error(_: Request, exc: RuleError) -> JSONResponse:
    return _error(422, exc.message, exc.field)


@app.exception_handler(RequestValidationError)
async def _validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    first = exc.errors()[0]
    loc = [str(p) for p in first.get("loc", ())]
    field = loc[1] if len(loc) > 1 else None
    label = _LABELS.get(field or "", (field or "Value").capitalize())
    kind = first.get("type", "")
    if kind == "missing":
        message = f"{label} is required"
    elif kind == "value_error":
        message = str(first.get("ctx", {}).get("error", f"{label} is invalid"))
    elif kind == "extra_forbidden":
        message = "Only the status of a task can be changed"
    elif kind == "enum":
        message = "Status must be one of: todo, in_progress, completed"
    else:
        message = f"{label} is invalid"
    return _error(422, message, field)


def _summary(meeting: MeetingRecord, task_count: int) -> MeetingSummary:
    return MeetingSummary(
        id=meeting.id,
        title=meeting.title,
        date=meeting.date,
        attendees=list(meeting.attendees),
        task_count=task_count,
    )


def _task(task: TaskRecord) -> Task:
    return Task(
        id=task.id,
        meeting_id=task.meeting_id,
        title=task.title,
        assignee=task.assignee,
        status=task.status,
    )


def _detail(meeting: MeetingRecord, tasks: list[TaskRecord]) -> MeetingDetail:
    return MeetingDetail(
        **_summary(meeting, len(tasks)).model_dump(),
        tasks=[_task(task) for task in tasks],
    )


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


# Endpoints are plain `def` so FastAPI runs them in a thread pool; the store's lock
# keeps concurrent requests from losing updates.
@app.get("/api/meetings", response_model=list[MeetingSummary])
def list_meetings(before: str | None = Query(None)) -> list[MeetingSummary]:
    """All meetings (calendar), or only those before the viewer's local date (Previous Meetings)."""
    before_date = None
    if before is not None:
        try:
            before_date = parse_iso_date(before, "Date")  # same date-only rule as Meeting.date
        except ValueError as error:
            raise RuleError("before", str(error)) from None
    return [_summary(meeting, count) for meeting, count in store.list_meetings(before_date)]


@app.post("/api/meetings", response_model=MeetingDetail, status_code=201)
def create_meeting(payload: MeetingCreate) -> MeetingDetail:
    meeting = store.create_meeting(payload.title, payload.date, payload.attendees)
    return _detail(meeting, [])


@app.get("/api/meetings/{meeting_id}", response_model=MeetingDetail)
def get_meeting(meeting_id: str) -> MeetingDetail:
    meeting, tasks = store.get_meeting(meeting_id)
    return _detail(meeting, tasks)


@app.post("/api/meetings/{meeting_id}/tasks", response_model=Task, status_code=201)
def create_task(meeting_id: str, payload: TaskCreate) -> Task:
    return _task(store.create_task(meeting_id, payload.title, payload.assignee))


@app.get("/api/tasks", response_model=list[TaskWithMeeting])
def list_tasks(assignee: str = Query(...)) -> list[TaskWithMeeting]:
    if not assignee.strip():
        raise RuleError("assignee", "Assignee is required")
    return [
        TaskWithMeeting(
            **_task(task).model_dump(),
            meeting_title=meeting.title,
            meeting_date=meeting.date,
        )
        for task, meeting in store.list_tasks_by_assignee(assignee)
    ]


@app.patch("/api/tasks/{task_id}", response_model=Task)
def update_task(task_id: str, payload: TaskStatusUpdate) -> Task:
    return _task(store.update_task_status(task_id, payload.status))
