"""MAT API: FastAPI app, CORS, uniform error bodies, and routes."""

import os

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .schemas import MeetingSummary
from .store import MeetingRecord, NotFoundError, RuleError, store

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


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


# Endpoints are plain `def` so FastAPI runs them in a thread pool; the store's lock
# keeps concurrent requests from losing updates.
@app.get("/api/meetings", response_model=list[MeetingSummary])
def list_meetings() -> list[MeetingSummary]:
    return [_summary(meeting, count) for meeting, count in store.list_meetings()]
